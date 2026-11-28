import os
from uuid import UUID

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import text

from .database import engine
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo
from typing import Literal

load_dotenv()

HELSINKI = ZoneInfo("Europe/Helsinki")


def helsinki_today() -> date:
    return datetime.now(HELSINKI).date()


def helsinki_day_bounds(day: date | None = None):
    day = day or helsinki_today()
    start = datetime.combine(day, time.min, tzinfo=HELSINKI)
    end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=HELSINKI)
    return start, end

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_PUBLISHABLE_KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]

bearer = HTTPBearer(auto_error=False)


# # =========== Models ===========

class WaterLogCreate(BaseModel):
    amount_glasses: int = Field(default=1, ge=1, le=1)


class CycleLogCreate(BaseModel):
    bleeding_level: Literal["none", "spotting", "light", "medium", "heavy"]
    cycle_note: str | None = None
    logged_date: date | None = None


class SymptomEntryCreate(BaseModel):
    symptom_id: UUID
    severity: int = Field(ge=0, le=3)


class TrackedSymptomsUpdate(BaseModel):
    symptom_ids: list[UUID] = Field(default_factory=list, max_length=50)


class CheckInCreate(BaseModel):
    mood: int | None = Field(default=None, ge=1, le=5)
    energy: int | None = Field(default=None, ge=1, le=5)
    note: str | None = None
    symptoms: list[SymptomEntryCreate] = Field(default_factory=list, max_length=50)

class WalkingRecord(BaseModel):
    id: int
    walk_date: date
    minutes: int = Field(gt=0)
    distance_km: float | None = Field(
        default=None,
        ge=0,
        allow_inf_nan=False,
    )

class WalkingResponse(BaseModel):
    walks: list[WalkingRecord]

class SleepLogCreate(BaseModel):
    bedtime_date: date | None = None
    duration_minutes: int = Field(ge=1, le=1440)
    quality: int | None = Field(default=None, ge=1, le=5)
    note: str | None = Field(default=None, max_length=500)

# # =========== Utility Functions ===========

def unauthorized():
    return HTTPException(
        status_code=401,
        detail="Please sign in to continue.",
        headers={"WWW-Authenticate": "Bearer"},
    )

def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> UUID:
    if credentials is None:
        raise unauthorized()

    try:
        response = httpx.get(
            f"{SUPABASE_URL}/auth/v1/user",
            headers={
                "apikey": SUPABASE_PUBLISHABLE_KEY,
                "Authorization": f"Bearer {credentials.credentials}",
            },
            timeout=10.0,
        )
    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="Sign-in verification is temporarily unavailable.",
        )

    if response.status_code in (401, 403):
        raise unauthorized()

    if response.status_code != 200:
        raise HTTPException(
            status_code=503,
            detail="Sign-in verification is temporarily unavailable.",
        )

    try:
        return UUID(response.json()["id"])
    except (ValueError, KeyError, TypeError):
        raise HTTPException(
            status_code=503,
            detail="Could not verify your account.",
        )

app = FastAPI(title="SabaiMai API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173",
                "https://sabaimai.vercel.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "message": "Sabai mai? Your backend is connected.",
    }


# # =========== GET ENDPOINTS ===========

@app.get("/check_ins")
def list_check_ins(
    user_id: UUID = Depends(get_current_user_id),
):
    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT id, mood, energy, note, created_at
                FROM public.check_ins
                WHERE user_id = :user_id
                ORDER BY created_at DESC
            """),
            {"user_id": user_id},
        )

        return [dict(row) for row in result.mappings().all()]

@app.get("/water-logs/today")
def get_today_water_total(
    user_id: UUID = Depends(get_current_user_id),
):
    start, end = helsinki_day_bounds()
    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT COALESCE(SUM(amount_glasses), 0) AS total_glasses
                FROM public.water_logs
                WHERE user_id = :user_id
                    AND logged_at >= :start
                    AND logged_at < :end
            """),
            {"user_id": user_id, "start": start, "end": end},
        )

        return dict(result.mappings().one())

@app.get("/water-logs")
def list_water_history(
    month: str = Query(pattern=r"^\d{4}-\d{2}$"),
    user_id: UUID = Depends(get_current_user_id),
):
    try:
        first_day = date.fromisoformat(f"{month}-01")
        end_day = (first_day + timedelta(days=32)).replace(day=1)
    except (ValueError, OverflowError):
        raise HTTPException(
            status_code=422,
            detail="Please choose a valid month in YYYY-MM format.",
        )

    start = datetime.combine(first_day, time.min, tzinfo=HELSINKI)
    end = datetime.combine(end_day, time.min, tzinfo=HELSINKI)

    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT
                    CAST(
                        logged_at AT TIME ZONE 'Europe/Helsinki'
                        AS date
                    ) AS logged_date,
                    SUM(amount_glasses) AS total_glasses
                FROM public.water_logs
                WHERE user_id = :user_id
                    AND logged_at >= :start
                    AND logged_at < :end
                GROUP BY 1
                ORDER BY 1
            """),
            {
                "user_id": user_id,
                "start": start,
                "end": end,
            },
        )

        return [dict(row) for row in result.mappings().all()]

@app.get("/bleeding-logs")
def list_bleeding_logs(
    month: str | None = None,
    user_id: UUID = Depends(get_current_user_id),
):
    if month is None:
        month = helsinki_today().strftime("%Y-%m")

    try:
        month_start = date.fromisoformat(f"{month}-01")
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail="Please use a month in this format: YYYY-MM.",
        )

    if month_start.month == 12:
        next_month_start = date(month_start.year + 1, 1, 1)
    else:
        next_month_start = date(month_start.year, month_start.month + 1, 1)

    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT id, logged_date, bleeding_level, cycle_note
                FROM public.cycle_logs
                WHERE user_id = :user_id
                    AND logged_date >= :month_start
                    AND logged_date < :next_month_start
                ORDER BY logged_date ASC
            """),
            {
                "user_id": user_id,
                "month_start": month_start,
                "next_month_start": next_month_start,
            },
        )

        entries = [dict(row) for row in result.mappings().all()]

    counts = {"none": 0, "spotting": 0, "light": 0, "medium": 0, "heavy": 0}
    for entry in entries:
        counts[entry["bleeding_level"]] += 1

    return {
        "month": month,
        "entries": entries,
        "bleedingDays": len(entries) - counts["none"],
        "counts": counts,
    }

@app.get("/daily-quote")
def get_daily_quote(
    user_id: UUID = Depends(get_current_user_id),
):
    today = helsinki_today().isoformat()

    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT quote_text, quote_author
                FROM public.quotes
                WHERE is_active = true
                ORDER BY
                    md5(
                        CAST(:user_id AS text)
                        || '-' || CAST(:today AS text)
                        || '-' || CAST(id AS text)
                    )
                LIMIT 1
            """),
            {"user_id": user_id, "today": today},
        )

        quote = result.mappings().first()

    if quote is None:
        raise HTTPException(
            status_code=404,
            detail="No quotes are available right now.",
        )

    return dict(quote)

@app.get("/symptoms")
def list_symptoms(
    user_id: UUID = Depends(get_current_user_id),
):
    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT
                    s.id,
                    s.slug,
                    s.label,
                    s.category,
                    (us.symptom_id IS NOT NULL) AS tracked
                FROM public.symptoms s
                LEFT JOIN public.user_symptoms us
                    ON us.symptom_id = s.id
                    AND us.user_id = :user_id
                WHERE s.is_active = true
                ORDER BY s.category, s.sort_order
            """),
            {"user_id": user_id},
        )

        return [dict(row) for row in result.mappings().all()]
    

@app.get("/symptom-entries")
def list_symptom_entries(
    days: int = Query(default=7),
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    user_id: UUID = Depends(get_current_user_id),
):
    if month is not None:
        try:
            first_day = date.fromisoformat(f"{month}-01")
            # Move into the next month, then go back to its first day.
            end_day = (first_day + timedelta(days=32)).replace(day=1)
        except (ValueError, OverflowError):
            raise HTTPException(
                status_code=422,
                detail="Please choose a valid month in YYYY-MM format.",
            )
    else:
        if days not in (7, 30):
            raise HTTPException(
                status_code=422,
                detail="Choose either 7 or 30 days.",
            )
        today = datetime.now(HELSINKI).date()
        first_day = today - timedelta(days=days - 1)
        end_day = today + timedelta(days=1)

    start = datetime.combine(first_day, time.min, tzinfo=HELSINKI)
    end = datetime.combine(end_day, time.min, tzinfo=HELSINKI)

    with engine.connect() as conn:
        symptoms = conn.execute(
            text("""
                SELECT s.id, s.label
                FROM public.user_symptoms us
                JOIN public.symptoms s ON s.id = us.symptom_id
                WHERE us.user_id = :user_id AND s.is_active = true
                ORDER BY s.category, s.sort_order, s.label
            """),
            {"user_id": user_id},
        ).mappings().all()

        entries = conn.execute(
            text("""
                SELECT
                    se.id,
                    se.symptom_id,
                    se.severity,
                    ci.created_at AS recorded_at,
                    CAST(
                        ci.created_at AT TIME ZONE 'Europe/Helsinki' AS date
                    ) AS logged_date,
                    ci.note
                FROM public.symptom_entries se
                JOIN public.check_ins ci ON ci.id = se.check_in_id
                WHERE se.user_id = :user_id
                    AND ci.user_id = :user_id
                    AND ci.created_at >= :start
                    AND ci.created_at < :end
                ORDER BY ci.created_at, se.id
            """),
            {"user_id": user_id, "start": start, "end": end},
        ).mappings().all()

        return {
            "dates": [
                first_day + timedelta(days=i) 
                for i in range((end_day - first_day).days)
            ],
            "symptoms": [dict(row) for row in symptoms],
            "entries": [dict(row) for row in entries],
        }

@app.get("/sleep-logs")
def list_sleep_logs(
    days: int = Query(default=7),
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    user_id: UUID = Depends(get_current_user_id),
):
    if month is not None:
        try:
            first_day = date.fromisoformat(f"{month}-01")
        except ValueError:
            raise HTTPException(status_code=422, detail="Please choose a valid month.")
        end_day = (first_day + timedelta(days=32)).replace(day=1)
    else:
        if days not in (7, 30):
            raise HTTPException(status_code=422, detail="Choose either 7 or 30 days.")
        today = datetime.now(HELSINKI).date()
        first_day = today - timedelta(days=days - 1)
        end_day = today + timedelta(days=1)

    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT
                    id,
                    bedtime_date,
                    duration_minutes,
                    CAST(ROUND(duration_minutes / 60.0, 2) AS float) AS hours,
                    quality,
                    note
                FROM public.sleep_logs
                WHERE user_id = :user_id
                    AND bedtime_date >= :first_day
                    AND bedtime_date < :end_day
                ORDER BY bedtime_date ASC
            """),
            {"user_id": user_id, "first_day": first_day, "end_day": end_day},
        )
        return [dict(row) for row in result.mappings().all()]

@app.get("/walking", response_model=WalkingResponse)
def list_walking_records(
    user_id: UUID = Depends(get_current_user_id),
):
    owner_id = os.environ.get("WALKING_OWNER_USER_ID", "")
    demo_id = os.environ.get("WALKING_DEMO_USER_ID", "")

    try:
        owner_uuid = UUID(owner_id)
        demo_uuid = UUID(demo_id) if demo_id else None
    except ValueError:
        raise HTTPException(
            status_code=503,
            detail="Walking integration is not configured.",
        )

    if demo_uuid == owner_uuid:
        raise HTTPException(
            status_code=503,
            detail="Walking integration accounts must be separate.",
        )

    if user_id == owner_uuid:
        walking_account = "owner"
    elif demo_uuid is not None and user_id == demo_uuid:
        walking_account = "demo"
    else:
        raise HTTPException(
            status_code=403,
            detail="Walking integration is not available for this account.",
        )

    tulenkki_url = os.environ.get("TULENKKI_API_URL", "").rstrip("/")
    integration_key = os.environ.get("TULENKKI_API_KEY", "")

    if not tulenkki_url or not integration_key:
        raise HTTPException(
            status_code=503,
            detail="Walking integration is not configured.",
        )

    try:
        response = httpx.get(
            f"{tulenkki_url}/integrations/sabaimai/walks",
            params={"account": walking_account},
            headers={
                "X-API-Key": integration_key,
            },
            timeout=httpx.Timeout(60.0, connect=10.0),
        )
        response.raise_for_status()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Your walks are taking a little longer to load. Please try again.",
        )

    except httpx.HTTPError:
        raise HTTPException(
            status_code=503,
            detail="Your walks aren't available right now. Please try again.",
        )

    try:
        return WalkingResponse.model_validate(response.json())

    except (ValueError, ValidationError):
        raise HTTPException(
            status_code=502,
            detail="Walking data could not be read. Please try again.",
        )

# # =========== POST ENDPOINTS ===========

@app.post("/check_ins")
def create_check_in(
    log: CheckInCreate,
    user_id: UUID = Depends(get_current_user_id),
):
    symptoms = {item.symptom_id: item.severity for item in log.symptoms}

    with engine.begin() as conn:
        if symptoms:
            valid = conn.execute(
                text("""
                    SELECT id FROM public.symptoms
                    WHERE is_active = true AND id = ANY(:ids)
                """),
                {"ids": list(symptoms.keys())},
            ).all()

            if len(valid) != len(symptoms):
                raise HTTPException(
                    status_code=400,
                    detail="One or more symptoms could not be found.",
                )

        result = conn.execute(
            text("""
                INSERT INTO public.check_ins (user_id, mood, energy, note)
                VALUES (:user_id, :mood, :energy, :note)
                RETURNING id, mood, energy, note, created_at
            """),
            {
                "user_id": user_id,
                "mood": log.mood,
                "energy": log.energy,
                "note": log.note,
            },
        )
        check_in = dict(result.mappings().one())

        for symptom_id, severity in symptoms.items():
            conn.execute(
                text("""
                    INSERT INTO public.symptom_entries
                        (check_in_id, user_id, symptom_id, severity)
                    VALUES
                        (:check_in_id, :user_id, :symptom_id, :severity)
                """),
                {
                    "check_in_id": check_in["id"],
                    "user_id": user_id,
                    "symptom_id": symptom_id,
                    "severity": severity,
                },
            )

        return check_in

    
@app.post("/water-logs")
def create_water_log(
    water: WaterLogCreate,
    user_id: UUID = Depends(get_current_user_id),
):
    with engine.begin() as conn:
        result = conn.execute(
            text("""
                INSERT INTO public.water_logs
                    (user_id, amount_glasses)
                VALUES
                    (:user_id, :amount_glasses)
                RETURNING id, user_id, amount_glasses, logged_at
            """),
            {
                "user_id": user_id,
                "amount_glasses": water.amount_glasses,
            },
        )

        return dict(result.mappings().one())

@app.post("/bleeding-logs")
def save_bleeding_log(
    log: CycleLogCreate,
    user_id: UUID = Depends(get_current_user_id),
):  
    logged_date = log.logged_date or helsinki_today()

    with engine.begin() as conn:
        result = conn.execute(
            text("""
                INSERT INTO public.cycle_logs
                    (user_id, logged_date, bleeding_level, cycle_note)
                VALUES
                    (:user_id, :logged_date, :bleeding_level, :cycle_note)
                ON CONFLICT (user_id, logged_date)
                DO UPDATE SET
                    bleeding_level = EXCLUDED.bleeding_level,
                    cycle_note = COALESCE(EXCLUDED.cycle_note, cycle_logs.cycle_note),
                    updated_at = now()
                RETURNING
                    id, logged_date, bleeding_level, cycle_note, created_at, updated_at
            """),
            {
                "user_id": user_id,
                "logged_date": logged_date,
                "bleeding_level": log.bleeding_level,
                "cycle_note": log.cycle_note,
            },
        )

        return dict(result.mappings().one())

@app.post("/sleep-logs")
def save_sleep_log(
    log: SleepLogCreate,
    user_id: UUID = Depends(get_current_user_id),
):
    bedtime_date = log.bedtime_date or (
        datetime.now(HELSINKI).date() - timedelta(days=1)
    )

    with engine.begin() as conn:
        result = conn.execute(
            text("""
                INSERT INTO public.sleep_logs
                    (user_id, bedtime_date, duration_minutes, quality, note)
                VALUES
                    (:user_id, :bedtime_date, :duration_minutes, :quality, :note)
                ON CONFLICT (user_id, bedtime_date)
                DO UPDATE SET
                    duration_minutes = EXCLUDED.duration_minutes,
                    quality = EXCLUDED.quality,
                    note = EXCLUDED.note,
                    updated_at = now()
                RETURNING
                    id, bedtime_date, duration_minutes, quality, note
            """),
            {
                "user_id": user_id,
                "bedtime_date": bedtime_date,
                "duration_minutes": log.duration_minutes,
                "quality": log.quality,
                "note": log.note,
            },
        )
        return dict(result.mappings().one())

    
# # =========== PUT ENDPOINTS ===========


@app.put("/symptoms/tracked")
def save_tracked_symptoms(
    body: TrackedSymptomsUpdate,
    user_id: UUID = Depends(get_current_user_id),
):
    symptom_ids = list(set(body.symptom_ids))

    with engine.begin() as conn:
        if symptom_ids:
            valid = conn.execute(
                text("""
                    SELECT id FROM public.symptoms
                    WHERE is_active = true AND id = ANY(:ids)
                """),
                {"ids": symptom_ids},
            ).all()

            if len(valid) != len(symptom_ids):
                raise HTTPException(
                    status_code=400,
                    detail="One or more symptoms could not be found.",
                )

        conn.execute(
            text("DELETE FROM public.user_symptoms WHERE user_id = :user_id"),
            {"user_id": user_id},
        )

        for symptom_id in symptom_ids:
            conn.execute(
                text("""
                    INSERT INTO public.user_symptoms (user_id, symptom_id)
                    VALUES (:user_id, :symptom_id)
                """),
                {"user_id": user_id, "symptom_id": symptom_id},
            )

    return {"saved": len(symptom_ids)}


# # =========== DELETE ENDPOINTS ===========
@app.delete("/water-logs/latest")
def remove_latest_water_log(
    user_id: UUID = Depends(get_current_user_id),
):
    start, end = helsinki_day_bounds()
    with engine.begin() as conn:
        result = conn.execute(
            text("""
                DELETE FROM public.water_logs
                WHERE id = (
                    SELECT id
                    FROM public.water_logs
                    WHERE user_id = :user_id
                        AND logged_at >= :start
                        AND logged_at < :end
                    ORDER BY logged_at DESC, id DESC
                    LIMIT 1
                )
                AND user_id = :user_id
                RETURNING id
            """),
            {"user_id": user_id, "start": start, "end": end},
        )

        deleted = result.mappings().first()

        if deleted is None:
            raise HTTPException(
                status_code=404,
                detail="No glasses to remove today.",
            )

        return {"removed": True}

@app.delete("/sleep-logs/{bedtime_date}")
def delete_sleep_log(
    bedtime_date: date,
    user_id: UUID = Depends(get_current_user_id),
):
    with engine.begin() as conn:
        result = conn.execute(
            text("""
                DELETE FROM public.sleep_logs
                WHERE user_id = :user_id AND bedtime_date = :bedtime_date
                RETURNING id
            """),
            {"user_id": user_id, "bedtime_date": bedtime_date},
        )
        if result.first() is None:
            raise HTTPException(status_code=404, detail="No sleep entry for that night.")
        return {"removed": True}