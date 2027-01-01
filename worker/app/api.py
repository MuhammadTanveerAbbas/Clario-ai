"""Internal HTTP API for operations: health, job status and media streaming.

The job endpoints require the shared secret. The /download endpoint requires a
short-lived HMAC token created by the web app, so links expire and cannot be
guessed.
"""

from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import FileResponse

from .config import load_settings
from .db import Database
from .download import download_path, safe_filename, verify_worker_token

app = FastAPI(title="Clario worker", version="0.2.0")


def _database() -> Database:
    return Database(load_settings().database_url)


def _authorize(authorization: str) -> None:
    settings = load_settings()
    if not settings.shared_secret:
        raise HTTPException(status_code=503, detail="Worker secret is not configured")
    if authorization != f"Bearer {settings.shared_secret}":
        raise HTTPException(status_code=401, detail="Unauthorized")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/jobs/{job_id}")
def job_status(job_id: str, authorization: str = Header(default="")) -> dict:
    _authorize(authorization)
    with _database().connect() as conn:
        row = conn.execute(
            """
            SELECT id, status, attempts, error, transcript_id, created_at, finished_at
              FROM transcription_jobs WHERE id = %s
            """,
            (job_id,),
        ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Job not found")
    return {k: (str(v) if v is not None else None) for k, v in row.items()}


@app.get("/download/{job_id}")
def download_stream(job_id: str, expires: int, token: str) -> FileResponse:
    """Stream a finished download. The file stays on disk only until the TTL."""
    settings = load_settings()
    if not verify_worker_token(settings.shared_secret, job_id, expires, token):
        raise HTTPException(status_code=403, detail="Invalid or expired link")

    with _database().connect() as conn:
        row = conn.execute(
            """
            SELECT id, status, title, file_ext, mime_type
              FROM download_jobs WHERE id = %s
            """,
            (job_id,),
        ).fetchone()
    if not row or row["status"] != "completed":
        raise HTTPException(status_code=404, detail="File is not ready")

    path = download_path(settings.download_dir, job_id, row["file_ext"] or "bin")
    if not path.exists():
        raise HTTPException(status_code=410, detail="File expired. Download it again.")

    return FileResponse(
        path,
        media_type=row["mime_type"] or "application/octet-stream",
        filename=safe_filename(row["title"] or "download", row["file_ext"] or "bin"),
    )
