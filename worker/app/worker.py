"""Background worker loop. Run with: python -m app.worker

Handles two queues:
1. download_jobs   media downloads (yt-dlp + FFmpeg)
2. transcription_jobs  Whisper transcription

Downloaded files wait in WORKER_DOWNLOAD_DIR for the user to fetch them over
the streaming API, then are deleted (TTL or after the stream).
"""

import shutil
import signal
import tempfile
import time
from pathlib import Path

from .config import Settings, load_settings
from .db import Database
from .download import download_media

_running = True


def _stop(signum, frame):  # noqa: ANN001
    global _running
    _running = False


def process_download(db: Database, settings: Settings, job: dict) -> None:
    job_dir = Path(settings.download_dir) / str(job["id"])
    workdir = Path(tempfile.mkdtemp(dir=settings.temp_dir))
    try:
        media = download_media(
            job["source_url"], job["format"], workdir, settings.max_download_bytes
        )
        job_dir.mkdir(parents=True, exist_ok=True)
        target = job_dir / f"file.{media['ext']}"
        shutil.move(str(media["path"]), target)
        db.complete_download_job(
            str(job["id"]),
            str(job["history_id"]) if job.get("history_id") else None,
            media["title"] or str(job["id"]),
            media["ext"],
            media["mime"],
            media["size"],
        )
        print(
            f"[worker] download {job['id']} ready ({media['size']} bytes)", flush=True
        )
    except Exception as exc:  # keep the worker alive on any job failure
        shutil.rmtree(job_dir, ignore_errors=True)
        status = db.fail_download_job(
            str(job["id"]),
            str(exc),
            settings.max_attempts,
            str(job["history_id"]) if job.get("history_id") else None,
        )
        print(f"[worker] download {job['id']} failed ({status}): {exc}", flush=True)
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


def cleanup_downloads(settings: Settings) -> None:
    """Delete completed downloads older than the TTL. Runs every loop."""
    base = Path(settings.download_dir)
    if not base.exists():
        return
    cutoff = time.time() - settings.download_ttl_seconds
    for folder in base.iterdir():
        try:
            if folder.is_dir() and folder.stat().st_mtime < cutoff:
                shutil.rmtree(folder, ignore_errors=True)
        except OSError:
            continue


def process_transcription(db: Database, settings: Settings, model, job: dict) -> None:  # noqa: ANN001
    from .transcribe import (
        TranscriptionError,
        download_audio,
        to_wav,
        transcribe,
    )

    workdir = Path(tempfile.mkdtemp(dir=settings.temp_dir))
    try:
        cached = db.cached_transcript(job["video_id"], settings.whisper_model)
        if cached:
            db.complete_job(job["id"], cached["id"])
            return

        audio, duration, _title = download_audio(
            job["video_id"], workdir, settings.max_duration_seconds
        )
        wav = to_wav(audio, workdir)
        text, language, segment_count = transcribe(model, wav, job.get("language"))

        if not text.strip():
            raise TranscriptionError("Whisper returned an empty transcript")

        transcript_id = db.save_transcript(
            video_id=job["video_id"],
            language=language,
            model=settings.whisper_model,
            text=text,
            segment_count=segment_count,
            duration_seconds=duration,
        )
        db.complete_job(job["id"], transcript_id)
    except Exception as exc:  # keep the worker alive on any job failure
        status = db.fail_or_retry(job["id"], str(exc), settings.max_attempts)
        print(
            f"[worker] transcription {job['id']} failed ({status}): {exc}", flush=True
        )
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


def run() -> None:
    settings = load_settings()
    Path(settings.temp_dir).mkdir(parents=True, exist_ok=True)
    Path(settings.download_dir).mkdir(parents=True, exist_ok=True)
    db = Database(settings.database_url)
    model = None  # loaded on the first transcription job

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT, _stop)

    print("[worker] ready", flush=True)
    while _running:
        cleanup_downloads(settings)

        job = db.claim_download_job()
        if job:
            process_download(db, settings, job)
            continue

        job = db.claim_job()
        if not job:
            time.sleep(settings.poll_interval_seconds)
            continue

        if model is None:
            from .transcribe import load_model

            model = load_model(settings)
        process_transcription(db, settings, model, job)


if __name__ == "__main__":
    run()
