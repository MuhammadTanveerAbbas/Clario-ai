"""Media downloads with yt-dlp. Files are streamed to the user and deleted.

Format ids are shared with the web app: src/config/downloads.ts (MEDIA_FORMATS).
Keep both lists in sync.
"""

import hashlib
import hmac
import mimetypes
import re
import time
from pathlib import Path


class DownloadError(Exception):
    pass


FORMAT_OPTIONS: dict[str, dict] = {
    "audio_mp3": {
        "format": "bestaudio/best",
        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            }
        ],
    },
    "audio_m4a": {
        "format": "bestaudio[ext=m4a]/bestaudio/best",
        "postprocessors": [{"key": "FFmpegExtractAudio", "preferredcodec": "m4a"}],
    },
    "audio_opus": {
        "format": "bestaudio[ext=webm]/bestaudio/best",
        "postprocessors": [{"key": "FFmpegExtractAudio", "preferredcodec": "opus"}],
    },
    "audio_wav": {
        "format": "bestaudio/best",
        "postprocessors": [{"key": "FFmpegExtractAudio", "preferredcodec": "wav"}],
    },
    "video_mp4_best": {
        "format": "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "merge_output_format": "mp4",
    },
    "video_mp4_1080": {
        "format": (
            "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/"
            "best[height<=1080][ext=mp4]/best[height<=1080]"
        ),
        "merge_output_format": "mp4",
    },
    "video_mp4_720": {
        "format": (
            "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/"
            "best[height<=720][ext=mp4]/best[height<=720]"
        ),
        "merge_output_format": "mp4",
    },
    "video_mp4_480": {
        "format": (
            "bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/"
            "best[height<=480][ext=mp4]/best[height<=480]"
        ),
        "merge_output_format": "mp4",
    },
    "video_webm": {
        "format": "bestvideo[ext=webm]+bestaudio[ext=webm]/best[ext=webm]/best",
        "merge_output_format": "webm",
    },
}


def format_options(format_id: str) -> dict:
    if format_id not in FORMAT_OPTIONS:
        raise DownloadError(f"Unknown format: {format_id}")
    return dict(FORMAT_OPTIONS[format_id])


def mime_for_ext(ext: str) -> str:
    return mimetypes.guess_type(f"file.{ext}")[0] or "application/octet-stream"


def safe_filename(title: str, ext: str) -> str:
    """A filename that is safe in headers and on disk."""
    cleaned = re.sub(r"[^\w.\- ]+", "_", (title or "").strip())
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" ._")[:120]
    return f"{cleaned or 'download'}.{ext or 'bin'}"


def sign_worker_token(secret: str, job_id: str, expires: int) -> str:
    payload = f"worker\n{job_id}\n{expires}".encode()
    return hmac.new(secret.encode(), payload, hashlib.sha256).hexdigest()


def verify_worker_token(secret: str, job_id: str, expires: int, token: str) -> bool:
    if not secret or expires < time.time():
        return False
    if not re.fullmatch(r"[0-9a-f]{64}", token or ""):
        return False
    expected = sign_worker_token(secret, job_id, expires)
    return hmac.compare_digest(expected, token)


JOB_ID_RE = re.compile(r"^[0-9a-fA-F-]{36}$")


def download_path(download_dir: str, job_id: str, ext: str) -> Path:
    if not JOB_ID_RE.fullmatch(job_id):
        raise DownloadError("Invalid job id")
    return Path(download_dir) / job_id / f"file.{ext or 'bin'}"


def download_media(url: str, format_id: str, workdir: Path, max_bytes: int) -> dict:
    """Download one URL with yt-dlp. Returns metadata for the DB and the file."""
    import yt_dlp  # imported lazily so tests run without the dependency

    options = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "retries": 2,
        "socket_timeout": 30,
        "outtmpl": str(workdir / "media.%(ext)s"),
        "max_filesize": max_bytes,
        **format_options(format_id),
    }
    try:
        with yt_dlp.YoutubeDL(options) as ydl:
            info = ydl.extract_info(url, download=True)
    except DownloadError:
        raise
    except Exception as exc:  # yt-dlp raises many types
        raise DownloadError(f"Download failed: {exc}") from exc

    files = [
        p for p in workdir.iterdir() if p.is_file() and p.name.startswith("media.")
    ]
    if not files:
        raise DownloadError(
            "The site returned no downloadable file (it may be larger than the limit or unavailable)"
        )
    file = max(files, key=lambda p: p.stat().st_size)
    size = file.stat().st_size
    if size > max_bytes:
        raise DownloadError(f"File is larger than {max_bytes // (1024 * 1024)} MB")

    ext = file.suffix.lstrip(".").lower() or "bin"
    return {
        "path": file,
        "ext": ext,
        "mime": mime_for_ext(ext),
        "size": size,
        "title": str((info or {}).get("title") or "")[:300],
    }
