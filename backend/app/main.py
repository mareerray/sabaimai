from fastapi import FastAPI  # pyright: ignore[reportMissingImports]
from fastapi.middleware.cors import CORSMiddleware  # pyright: ignore[reportMissingImports]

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






# from fastapi import FastAPI  # pyright: ignore[reportMissingImports]

# app = FastAPI(title="SabaiMai API")

# @app.get("/api/health")
# def health_check():
#     return {
#         "status": "ok",
#         "message": "Sabai mai? Your backend is connected."
#     }