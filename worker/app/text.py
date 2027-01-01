"""Small pure helpers, kept importable without heavy ML dependencies."""

from typing import Iterable


def join_segments(segments: Iterable[str]) -> str:
    """Join Whisper segments into readable paragraphs."""
    parts = [s.strip() for s in segments if s and s.strip()]
    if not parts:
        return ""
    text = " ".join(parts)
    sentences = [
        s
        for s in text.replace("? ", "?|")
        .replace("! ", "!|")
        .replace(". ", ".|")
        .split("|")
        if s
    ]
    paragraphs = []
    for i in range(0, len(sentences), 3):
        paragraphs.append(" ".join(sentences[i : i + 3]).strip())
    return "\n\n".join(p for p in paragraphs if p)


def normalize_language(code: str | None) -> str:
    """Whisper returns values like 'en' or 'pt-BR'. Store a short code."""
    if not code:
        return "en"
    return code.split("-")[0].lower()[:20]


def is_within_duration(duration_seconds: int | None, max_seconds: int) -> bool:
    if not duration_seconds:
        return True  # unknown duration, let the download limits decide
    return duration_seconds <= max_seconds
