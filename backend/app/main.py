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


load_dotenv()

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_PUBLISHABLE_KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]

bearer = HTTPBearer(auto_error=False)


class CheckInCreate(BaseModel):
    mood: int = Field(ge=1, le=5)
    energy: int | None = Field(default=None, ge=1, le=5)
    note: str | None = None


class WaterLogCreate(BaseModel):
    amount_glasses: int = Field(default=1, ge=1, le=1)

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
    allow_origins=["http://localhost:5173"],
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

    
# # =========== POST ENDPOINTS ===========

@app.post("/check_ins")
def create_check_in(
    log: CheckInCreate,
    user_id: UUID = Depends(get_current_user_id),
):
    with engine.begin() as conn:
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

        return dict(result.mappings().one())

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