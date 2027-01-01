"""Database access for the worker. All writes use the service role connection."""

from contextlib import contextmanager
from typing import Iterator, Optional

import psycopg
from psycopg.rows import dict_row


class Database:
    def __init__(self, dsn: str) -> None:
        self._dsn = dsn

    @contextmanager
    def connect(self) -> Iterator[psycopg.Connection]:
        with psycopg.connect(self._dsn, row_factory=dict_row) as conn:
            yield conn

    def claim_job(self) -> Optional[dict]:
        with self.connect() as conn:
            row = conn.execute(
                """
                UPDATE transcription_jobs
                   SET status = 'processing',
                       attempts = attempts + 1,
                       started_at = NOW(),
                       updated_at = NOW()
                 WHERE id = (
                   SELECT id FROM transcription_jobs
                    WHERE status = 'queued'
                    ORDER BY created_at
                    FOR UPDATE SKIP LOCKED
                    LIMIT 1
                 )
                RETURNING *
                """
            ).fetchone()
            conn.commit()
            return row

    def cached_transcript(self, video_id: str, model: str) -> Optional[dict]:
        with self.connect() as conn:
            return conn.execute(
                """
                SELECT id, language FROM transcripts
                 WHERE video_id = %s AND source = 'whisper' AND model = %s
                 ORDER BY created_at DESC LIMIT 1
                """,
                (video_id, model),
            ).fetchone()

    def save_transcript(
        self,
        video_id: str,
        language: str,
        model: str,
        text: str,
        segment_count: int,
        duration_seconds: int,
    ) -> str:
        with self.connect() as conn:
            row = conn.execute(
                """
                INSERT INTO transcripts
                  (video_id, language, source, model, text, segment_count, duration_seconds)
                VALUES (%s, %s, 'whisper', %s, %s, %s, %s)
                ON CONFLICT (video_id, language, source, model)
                DO UPDATE SET text = EXCLUDED.text
                RETURNING id
                """,
                (video_id, language, model, text, segment_count, duration_seconds),
            ).fetchone()
            conn.commit()
            return str(row["id"])

    def complete_job(self, job_id: str, transcript_id: str) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                UPDATE transcription_jobs
                   SET status = 'completed', transcript_id = %s, error = NULL,
                       finished_at = NOW(), updated_at = NOW()
                 WHERE id = %s
                """,
                (transcript_id, job_id),
            )
            conn.commit()

    def fail_or_retry(self, job_id: str, error: str, max_attempts: int) -> str:
        with self.connect() as conn:
            row = conn.execute(
                """
                UPDATE transcription_jobs
                   SET status = CASE WHEN attempts >= %s THEN 'failed' ELSE 'queued' END,
                       error = %s,
                       updated_at = NOW(),
                       finished_at = CASE WHEN attempts >= %s THEN NOW() ELSE NULL END
                 WHERE id = %s
                RETURNING status
                """,
                (max_attempts, error[:2000], max_attempts, job_id),
            ).fetchone()
            conn.commit()
            return str(row["status"]) if row else "unknown"

    # ─── Media download jobs (download_jobs) ─────────────────────────────────

    def claim_download_job(self) -> Optional[dict]:
        with self.connect() as conn:
            row = conn.execute(
                """
                UPDATE download_jobs
                   SET status = 'processing',
                       attempts = attempts + 1,
                       started_at = NOW(),
                       updated_at = NOW()
                 WHERE id = (
                   SELECT id FROM download_jobs
                    WHERE status = 'queued'
                    ORDER BY created_at
                    FOR UPDATE SKIP LOCKED
                    LIMIT 1
                 )
                RETURNING *
                """
            ).fetchone()
            conn.commit()
            return row

    def complete_download_job(
        self,
        job_id: str,
        history_id: Optional[str],
        title: str,
        ext: str,
        mime: str,
        size: int,
    ) -> None:
        with self.connect() as conn:
            conn.execute(
                """
                UPDATE download_jobs
                   SET status = 'completed', error = NULL, title = %s,
                       file_ext = %s, mime_type = %s, size_bytes = %s,
                       finished_at = NOW(), updated_at = NOW()
                 WHERE id = %s
                """,
                (title[:300], ext[:10], mime[:100], size, job_id),
            )
            if history_id:
                conn.execute(
                    """
                    UPDATE download_history
                       SET status = 'completed', title = %s, size_bytes = %s, error = NULL
                     WHERE id = %s
                    """,
                    (title[:300], size, history_id),
                )
            conn.commit()

    def fail_download_job(
        self, job_id: str, error: str, max_attempts: int, history_id: Optional[str]
    ) -> str:
        with self.connect() as conn:
            row = conn.execute(
                """
                UPDATE download_jobs
                   SET status = CASE WHEN attempts >= %s THEN 'failed' ELSE 'queued' END,
                       error = %s,
                       updated_at = NOW(),
                       finished_at = CASE WHEN attempts >= %s THEN NOW() ELSE NULL END
                 WHERE id = %s
                RETURNING status
                """,
                (max_attempts, error[:2000], max_attempts, job_id),
            ).fetchone()
            status = str(row["status"]) if row else "unknown"
            if history_id and status == "failed":
                conn.execute(
                    """
                    UPDATE download_history
                       SET status = 'failed', error = %s
                     WHERE id = %s
                    """,
                    (error[:500], history_id),
                )
            conn.commit()
            return status
