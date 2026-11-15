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


class MoodLogCreate(BaseModel):
    mood: int = Field(ge=1, le=5)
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

@app.get("/mood-logs")
def list_mood_logs(
    user_id: UUID = Depends(get_current_user_id),
):
    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT id, mood, note, created_at
                FROM public.mood_logs
                WHERE user_id = :user_id
                ORDER BY created_at DESC
            """),
            {"user_id": user_id},
        )

        return [dict(row) for row in result.mappings().all()]


# # =========== POST ENDPOINTS ===========

@app.post("/mood-logs")
def create_mood_log(
    log: MoodLogCreate,
    user_id: UUID = Depends(get_current_user_id),
):
    with engine.begin() as conn:
        result = conn.execute(
            text("""
                INSERT INTO public.mood_logs (user_id, mood, note)
                VALUES (:user_id, :mood, :note)
                RETURNING id, mood, note, created_at
            """),
            {
                "user_id": user_id,
                "mood": log.mood,
                "note": log.note,
            },
        )

        return dict(result.mappings().one())

# from fastapi import FastAPI  # pyright: ignore[reportMissingImports]
# from fastapi.middleware.cors import CORSMiddleware  # pyright: ignore[reportMissingImports]
# from sqlalchemy import text
# from .database import engine
# from pydantic import BaseModel  # pyright: ignore[reportMissingImports]
# from typing import Optional  # pyright: ignore[reportMissingImports]
# from fastapi.middleware.cors import CORSMiddleware

# # When someone sends a mood log, it must have a mood number. The note is optional and can be left out.
# class MoodLogCreate(BaseModel):
#     mood: int
#     note: Optional[str] = None

# app = FastAPI(title="SabaiMai API")

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["http://localhost:5173"],
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# @app.get("/api/health")
# def health_check():
#     return {
#         "status": "ok",
#         "message": "Sabai mai? Your backend is connected.",
#     }

# @app.get("/db-check")
# def db_check():
#     with engine.connect() as conn:
#         result = conn.execute(text("SELECT 1"))
#         return {"database": "connected", "result": result.scalar()}
    
# # =========== GET ENDPOINTS ===========

# @app.get("/mood-logs")
# def list_mood_logs():
#     with engine.connect() as conn:
#         result = conn.execute(
#             text("""
#                 SELECT id, mood, note, created_at
#                 FROM mood_logs
#                 ORDER BY created_at DESC
#             """)
#         )
#         rows = result.mappings().all()
#         return [dict(r) for r in rows]

# # =========== POST ENDPOINTS ===========

# @app.post("/mood-logs")
# def create_mood_log(log: MoodLogCreate):
#     with engine.begin() as conn:
#         result = conn.execute(
#             text("""
#                 INSERT INTO mood_logs (mood, note)
#                 VALUES (:mood, :note)
#                 RETURNING id, mood, note, created_at
#             """),
#             {"mood": log.mood, "note": log.note}
#         )
#         row = result.mappings().one()
#         return dict(row)

