# Clario Worker

A small Python service with two jobs:

1. **Transcription**: turns queued transcription jobs into real transcripts.
2. **Media downloads**: runs yt-dlp + FFmpeg for the Downloader page.

It exists because Whisper, audio downloads and media conversion cannot run
reliably inside short-lived Vercel serverless requests.

## How it fits

```
Clario API  ->  transcription_jobs  ->  this worker  ->  transcripts
            ->  download_jobs       ->  this worker  ->  temp file
                                                  |
                                                  v
                                     signed /download/{id} stream
                                                  |
                                                  v
                                      deleted after TTL (15 min)

```

- The web app inserts job rows (migrations 0003 and 0004).
- The worker claims one job at a time with `FOR UPDATE SKIP LOCKED`, so two
  workers never process the same job.
- Media is downloaded with `yt-dlp`, converted with `ffmpeg`, kept in
  `WORKER_DOWNLOAD_DIR` only until the user fetches it, then deleted.
- Nothing is written to the database except job status and metadata.

## Commands

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt

# worker loop
python -m app.worker

# internal API (health, job status)
uvicorn app.api:app --host 0.0.0.0 --port 8000

# tests (pure helpers, no model needed)
pytest
```

## Configuration

Copy `.env.example` to `.env` and fill it in. `DATABASE_URL` and
`WORKER_SHARED_SECRET` are required.

## Choosing the Whisper model

Do not guess. Measure on the machine that will run the worker:

| Model | Speed on CPU | Quality |
|-------|--------------|---------|
| tiny, base | fastest | rough, good for testing |
| small | balanced | usable for clear speech |
| medium | slow on CPU | better |
| large-v3-turbo | needs a GPU to be practical | best speed/quality on GPU |
| large-v3 | slowest | best quality |

On a 4-thread CPU laptop, start with `small` and `int8`. On a GPU host, use
`large-v3-turbo` with `float16`. The `WHISPER_*` variables set this.

## Deployment

Any container host works: Fly.io, Railway, Render, or a VPS.

1. Build the image from this folder.
2. Set the environment variables from `.env.example`.
3. Run `python -m app.worker` for the worker and optionally the API command.
4. Give the worker enough disk for one audio file and enough CPU for the
   chosen model.

Never put `DATABASE_URL` or the worker secret in client-side code.

## Legal and access notes

The worker only downloads media the user asks to process. It does not bypass
paywalls, logins or access controls. Respect YouTube's terms and the rights of
the content owner.
