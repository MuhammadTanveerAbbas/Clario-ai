import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.download import (  # noqa: E402
    DownloadError,
    download_path,
    format_options,
    mime_for_ext,
    safe_filename,
    sign_worker_token,
    verify_worker_token,
)


def test_format_options_known():
    assert format_options("audio_mp3")["postprocessors"][0]["preferredcodec"] == "mp3"
    assert format_options("video_mp4_1080")["merge_output_format"] == "mp4"


def test_format_options_unknown():
    try:
        format_options("nope")
    except DownloadError:
        return
    raise AssertionError("expected DownloadError")


def test_mime_for_ext():
    assert mime_for_ext("mp3") == "audio/mpeg"
    assert mime_for_ext("mp4") == "video/mp4"
    assert mime_for_ext("pdf") == "application/pdf"
    assert mime_for_ext("unknownext") == "application/octet-stream"


def test_safe_filename():
    assert safe_filename("My Video: part 1/2", "mp4") == "My Video_ part 1_2.mp4"
    assert safe_filename("", "bin") == "download.bin"
    # Leading dots and slashes are stripped, so no path traversal is possible.
    assert safe_filename("../../etc/passwd", "txt") == "etc_passwd.txt"


def test_token_roundtrip_and_tampering():
    secret = "test-secret"
    job = "11111111-1111-1111-1111-111111111111"
    expires = int(time.time()) + 60
    token = sign_worker_token(secret, job, expires)
    assert verify_worker_token(secret, job, expires, token)
    assert not verify_worker_token(secret, job, expires + 1, token)
    assert not verify_worker_token(secret, job, expires, "0" * 64)
    assert not verify_worker_token("other", job, expires, token)


def test_token_expired():
    secret = "test-secret"
    job = "11111111-1111-1111-1111-111111111111"
    expires = int(time.time()) - 1
    token = sign_worker_token(secret, job, expires)
    assert not verify_worker_token(secret, job, expires, token)


def test_download_path_rejects_bad_ids():
    assert (
        download_path("/tmp/x", "11111111-1111-1111-1111-111111111111", "mp4").name
        == "file.mp4"
    )
    try:
        download_path("/tmp/x", "../../etc", "txt")
    except DownloadError:
        return
    raise AssertionError("expected DownloadError")
