from fastapi import FastAPI  # pyright: ignore[reportMissingImports]
from fastapi.middleware.cors import CORSMiddleware  # pyright: ignore[reportMissingImports]
from sqlalchemy import text
from .database import engine
from pydantic import BaseModel  # pyright: ignore[reportMissingImports]
from typing import Optional  # pyright: ignore[reportMissingImports]
from fastapi.middleware.cors import CORSMiddleware

# When someone sends a mood log, it must have a mood number. The note is optional and can be left out.
class MoodLogCreate(BaseModel):
    mood: int
    note: Optional[str] = None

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

@app.get("/db-check")
def db_check():
    with engine.connect() as conn:
        result = conn.execute(text("SELECT 1"))
        return {"database": "connected", "result": result.scalar()}
    
# =========== GET ENDPOINTS ===========

@app.get("/mood-logs")
def list_mood_logs():
    with engine.connect() as conn:
        result = conn.execute(
            text("""
                SELECT id, mood, note, created_at
                FROM mood_logs
                ORDER BY created_at DESC
            """)
        )
        rows = result.mappings().all()
        return [dict(r) for r in rows]

# =========== POST ENDPOINTS ===========

@app.post("/mood-logs")
def create_mood_log(log: MoodLogCreate):
    with engine.begin() as conn:
        result = conn.execute(
            text("""
                INSERT INTO mood_logs (mood, note)
                VALUES (:mood, :note)
                RETURNING id, mood, note, created_at
            """),
            {"mood": log.mood, "note": log.note}
        )
        row = result.mappings().one()
        return dict(row)

# from fastapi import FastAPI  # pyright: ignore[reportMissingImports]

# app = FastAPI(title="SabaiMai API")

# @app.get("/api/health")
# def health_check():
#     return {
#         "status": "ok",
#         "message": "Sabai mai? Your backend is connected."
#     }