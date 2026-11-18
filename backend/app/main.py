import os
from uuid import UUID

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field
from sqlalchemy import text

from .database import engine
from datetime import date
from typing import Literal

load_dotenv()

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
    mood: int = Field(ge=1, le=5)
    energy: int | None = Field(default=None, ge=1, le=5)
    note: str | None = None
    symptoms: list[SymptomEntryCreate] = Field(default_factory=list, max_length=50)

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
    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT COALESCE(SUM(amount_glasses), 0) AS total_glasses
                FROM public.water_logs
                WHERE user_id = :user_id
                AND logged_at >= date_trunc('day', now())
            """),
            {"user_id": user_id},
        )

        return dict(result.mappings().one())

@app.get("/bleeding-logs")
def list_bleeding_logs(
    month: str | None = None,
    user_id: UUID = Depends(get_current_user_id),
):
    if month is None:
        month = date.today().strftime("%Y-%m")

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
    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT quote_text, quote_author
                FROM public.quotes
                WHERE is_active = true
                ORDER BY
                    md5(
                        CAST(:user_id AS text)
                        || '-' || CAST(CURRENT_DATE AS text)
                        || '-' || CAST(id AS text)
                    )
                LIMIT 1
            """),
            {"user_id": user_id},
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
    
    
# # =========== POST ENDPOINTS ===========

# @app.post("/check_ins")
# def create_check_in(
#     log: CheckInCreate,
#     user_id: UUID = Depends(get_current_user_id),
# ):
#     with engine.begin() as conn:
#         result = conn.execute(
#             text("""
#                 INSERT INTO public.check_ins (user_id, mood, energy, note)
#                 VALUES (:user_id, :mood, :energy, :note)
#                 RETURNING id, mood, energy, note, created_at
#             """),
#             {
#                 "user_id": user_id,
#                 "mood": log.mood,
#                 "energy": log.energy,
#                 "note": log.note,
#             },
#         )

#         return dict(result.mappings().one())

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
    logged_date = log.logged_date or date.today()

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
    with engine.begin() as conn:
        result = conn.execute(
            text("""
                DELETE FROM public.water_logs
                WHERE id = (
                    SELECT id
                    FROM public.water_logs
                    WHERE user_id = :user_id
                        AND logged_at >= date_trunc('day', now())
                        AND logged_at < date_trunc('day', now())
                            + interval '1 day'
                    ORDER BY logged_at DESC, id DESC
                    LIMIT 1
                )
                AND user_id = :user_id
                RETURNING id
            """),
            {"user_id": user_id},
        )

        deleted = result.mappings().first()

        if deleted is None:
            raise HTTPException(
                status_code=404,
                detail="No glasses to remove today.",
            )

        return {"removed": True}