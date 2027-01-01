"""Configuration for the Clario worker (transcription and media downloads)."""

import os
from dataclasses import dataclass


def _int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, str(default)))
    except ValueError:
        return default


@dataclass(frozen=True)
class Settings:
    database_url: str
    shared_secret: str
    whisper_model: str
    whisper_device: str
    whisper_compute_type: str
    max_duration_seconds: int
    poll_interval_seconds: int
    max_attempts: int
    temp_dir: str
    download_dir: str
    download_ttl_seconds: int
    max_download_bytes: int


def load_settings() -> Settings:
    database_url = os.environ.get("DATABASE_URL", "").strip()
    if not database_url:
        raise RuntimeError(
            "DATABASE_URL is required (Supabase Postgres connection string)"
        )
    return Settings(
        database_url=database_url,
        shared_secret=os.environ.get("WORKER_SHARED_SECRET", "").strip(),
        # Model choice is measured, not assumed. See worker/README.md.
        whisper_model=os.environ.get("WHISPER_MODEL", "small"),
        whisper_device=os.environ.get("WHISPER_DEVICE", "cpu"),
        whisper_compute_type=os.environ.get("WHISPER_COMPUTE_TYPE", "int8"),
        max_duration_seconds=_int("MAX_VIDEO_DURATION_SECONDS", 10800),
        poll_interval_seconds=_int("POLL_INTERVAL_SECONDS", 5),
        max_attempts=_int("MAX_ATTEMPTS", 3),
        temp_dir=os.environ.get("WORKER_TEMP_DIR", "/tmp/clario-worker"),
        # Completed downloads wait here for the user to fetch them, then are
        # deleted. The web app has the same 500 MB cap.
        download_dir=os.environ.get("WORKER_DOWNLOAD_DIR", "/tmp/clario-downloads"),
        download_ttl_seconds=_int("DOWNLOAD_TTL_SECONDS", 900),
        max_download_bytes=_int("MAX_DOWNLOAD_BYTES", 500 * 1024 * 1024),
    )
