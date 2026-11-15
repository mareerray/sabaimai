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

