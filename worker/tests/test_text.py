import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.text import is_within_duration, join_segments, normalize_language  # noqa: E402


def test_join_segments_groups_sentences():
    assert (
        join_segments([" One. Two. ", "Three. Four. Five."])
        == "One. Two. Three.\n\nFour. Five."
    )


def test_join_segments_empty():
    assert join_segments([]) == ""
    assert join_segments(["", "  "]) == ""


def test_normalize_language():
    assert normalize_language(None) == "en"
    assert normalize_language("EN") == "en"
    assert normalize_language("pt-BR") == "pt"


def test_duration_guard():
    assert is_within_duration(None, 100) is True
    assert is_within_duration(100, 100) is True
    assert is_within_duration(101, 100) is False
