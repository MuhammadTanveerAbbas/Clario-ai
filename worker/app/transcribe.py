"""Audio download and Whisper transcription."""

import subprocess
from pathlib import Path

import yt_dlp
from faster_whisper import WhisperModel

from .config import Settings
from .text import is_within_duration, join_segments, normalize_language


class TranscriptionError(Exception):
    pass


def download_audio(
    video_id: str, workdir: Path, max_duration: int
) -> tuple[Path, int, str]:
    """Download the best audio track with yt-dlp. Returns (file, duration, title)."""
    url = f"https://www.youtube.com/watch?v={video_id}"
    options = {
        "format": "bestaudio/best",
        "outtmpl": str(workdir / "audio.%(ext)s"),
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "retries": 2,
        "socket_timeout": 30,
    }
    try:
        with yt_dlp.YoutubeDL(options) as ydl:
            info = ydl.extract_info(url, download=True)
    except Exception as exc:  # yt-dlp raises many types
        raise TranscriptionError(f"Could not download audio: {exc}") from exc

    duration = int(info.get("duration") or 0)
    if not is_within_duration(duration, max_duration):
        raise TranscriptionError(
            f"Video is too long ({duration}s, limit {max_duration}s)"
        )

    files = [p for p in workdir.iterdir() if p.name.startswith("audio.")]
    if not files:
        raise TranscriptionError("Download produced no audio file")
    return files[0], duration, str(info.get("title") or "")


def to_wav(audio: Path, workdir: Path) -> Path:
    """Convert any audio to 16 kHz mono wav, which Whisper expects."""
    wav = workdir / "audio.wav"
    command = [
        "ffmpeg",
        "-y",
        "-i",
        str(audio),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        str(wav),
    ]
    try:
        subprocess.run(command, check=True, capture_output=True, timeout=900)
    except subprocess.TimeoutExpired as exc:
        raise TranscriptionError("ffmpeg timed out") from exc
    except subprocess.CalledProcessError as exc:
        detail = exc.stderr.decode("utf-8", "ignore")[:500]
        raise TranscriptionError(f"ffmpeg failed: {detail}") from exc
    if not wav.exists():
        raise TranscriptionError("ffmpeg produced no wav file")
    return wav


def load_model(settings: Settings) -> WhisperModel:
    return WhisperModel(
        settings.whisper_model,
        device=settings.whisper_device,
        compute_type=settings.whisper_compute_type,
    )


def transcribe(
    model: WhisperModel, wav: Path, language: str | None
) -> tuple[str, str, int]:
    """Returns (text, language code, segment count). Never invents content."""
    segments, info = model.transcribe(
        str(wav),
        language=None if language in (None, "", "auto") else language,
        vad_filter=True,
        beam_size=5,
    )
    collected: list[str] = []
    count = 0
    for segment in segments:
        collected.append(segment.text)
        count += 1
    text = join_segments(collected)
    return text, normalize_language(getattr(info, "language", None)), count
