from fastapi import FastAPI  # pyright: ignore[reportMissingImports]
from fastapi.middleware.cors import CORSMiddleware  # pyright: ignore[reportMissingImports]
from sqlalchemy import text
from .database import engine

app = FastAPI(title="SabaiMai API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["GET"],
    allow_headers=[],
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




# from fastapi import FastAPI  # pyright: ignore[reportMissingImports]

# app = FastAPI(title="SabaiMai API")

# @app.get("/api/health")
# def health_check():
#     return {
#         "status": "ok",
#         "message": "Sabai mai? Your backend is connected."
#     }