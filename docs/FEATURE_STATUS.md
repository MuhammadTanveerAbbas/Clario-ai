# Clario Feature Status

Audited on 2026-12-19. Updated on 2026-12-31 for the SHIP cleanup round. Labels:

- **PASS**: implemented and verified
- **PARTIAL**: implemented but not fully verified, or missing pieces
- **BLOCKED**: needs an external credential or service
- **FAIL**: broken or missing

"Verified" means I read the code and, where listed, ran a check. No feature
below was tested end to end in a browser, because that needs a test Supabase
project and running servers.

## Core features

| Feature | Status | Evidence and remaining work |
|---------|--------|-----------------------------|
| Auth: sign up, sign in, sign out, reset | PARTIAL | Supabase SSR flow in `src/lib/supabase/*` and `(auth)` pages. Open redirect fixed in sign-in. Needs E2E. |
| Summarizer, pasted text | PARTIAL | `api/summarize` with 10 API modes, zod validation, chunking via `ai-fallback`. Usage now reserved atomically. Not run against a live provider. |
| Summarizer modes | PARTIAL | UI registers 9 modes (`summarizer/page.tsx:129-337`). API supports 10, including `eli5` which the UI never offers. "Brutal Roast" does not exist anywhere. |
| Summarizer, web URL | PARTIAL | `api/fetch-url` with SSRF guard, Readability extraction, 60k cap. Hardened ranges. Not run in a browser. |
| Summarizer, YouTube | PARTIAL | Real captions via `youtubei.js`, no fabricated transcript. Captionless videos queue a real job through `/api/transcription` for the Python worker. Needs a deployed worker host to run end to end. |
| Summary history | PASS | Written to `summarizer_history`. `/api/history` now returns one unified feed (summaries, remixes, chats, comments, repurpose), and the History page shows it with type filters. |
| Export Markdown and text | PARTIAL | Client-side Blob download (`summarizer/page.tsx:553-559`) plus an unused `api/summarize/export`. |
| Export PDF | PARTIAL | `jspdf` is installed. No verified PDF flow was found. |
| Export Notion and Google Docs | FAIL | Advertised on pricing, not implemented. Needs OAuth apps (blocked). |
| Remix Studio | PASS | 10 distinct format prompts in `api/remix`. History is written to `remix_history`, the brand voice is read from the active database row, and the format limit (3 free, 10 pro) is enforced in the API and shown in the UI. |
| Repurpose | PARTIAL | `api/repurpose/generate`, overlapping with Remix. Now metered. |
| Creator modes | PARTIAL | `api/creator-modes` has no caller. Now metered. |
| AI Chat | PARTIAL | Messages persist in `chat_sessions` and `chat_messages`. Session ownership checked and writes awaited. No streaming. Rename and delete live in the page code. Needs E2E. |
| Brand Voice CRUD | PARTIAL | Page writes directly to `brand_voices`. API routes `brand-voice` and `activate` have no caller. |
| Brand Voice analysis | PARTIAL | `api/brand-voice/analyze` reads a writing sample with Groq and fills tone, vocabulary, personality and description. The page has the samples field and the Analyze button. Not run against a live provider. |
| Brand Voice plan limits | PASS | DB trigger in `supabase/routines.sql` enforces 1 free and 3 pro, and the UI turns the limit error into a clear upgrade message. |
| Calendar | PARTIAL | Direct `calendar_events` CRUD in the page, no API route. Not tested, timezone handling unverified. |
| Comments generator | PARTIAL | `api/comments/generate` with history. Now metered. |
| Toolkit (5 tools) | PARTIAL | `api/ai/run` with a shared task map (`src/config/toolkit.ts`). Image Prompt Generator added. Each tool now shows recent runs with copy. Now metered. |
| Queue | PARTIAL | `api/queue` CRUD. |
| Templates | PARTIAL | `api/templates` CRUD. |
| AI Memory | PARTIAL | Stored in `ai_memory`, but no AI route reads it. |
| Dashboard | PARTIAL | Real queries against `profiles`, `usage_tracking`, `brand_voices`, history. |
| Analytics charts | PARTIAL | Real events from `usage_tracking`, deterministic UTC day keys, all event types labeled. Cross-user admin view added at `/admin` (`api/admin/analytics`, `ADMIN_EMAIL` gated). Needs a browser pass. |
| Downloader | PARTIAL | `/downloader` page, `POST /api/download/file` (signed GET stream, SSRF-guarded, 500 MB cap) and `POST/GET /api/download` (worker media jobs). `supabase/schema.sql` defines `download_history` and `download_jobs` with RLS. Files are never stored, only metadata. Media streaming is not tested end to end because the worker has no host. |
| Usage limits | PASS | `reserve_usage` enforces atomically in the DB and all AI routes reserve before generating. Remix formats, brand voices and requests are gated server-side and in the DB. Exports are not a paid feature any more. |
| Billing, Stripe | WORKING | Checkout (dynamic payment methods, subscription metadata carries userId), portal, signed webhook with idempotency, async-payment gating, and Stripe-retryable failures on missing profile rows. End-to-end money flow not yet exercised against a live Stripe sandbox. |
| Pricing page claims | PASS | Notion/Docs export and the image prompt generator were removed from the pricing page and landing page. Model names updated. Remaining claims (requests, remix formats, brand voices) are enforced. |

## Database and operations

| Item | Status | Evidence |
|------|--------|----------|
| Schema | PASS | 22 tables plus 2 views, 30 RLS policies, RLS on all tables. |
| SQL layout | PASS | Final state in `supabase/schema.sql`, `routines.sql`, `security.sql`. |
| RLS isolation | PASS | SQL assertions 1-19 covering plan tampering, email spoofing, cross-user reads and writes, chat session ownership, usage events, quota RPCs, brand voice limits, download history isolation and one-active-download. |
| Cron cleanup | PARTIAL | Secret check fixed. No scheduler is defined in the repo. |
| Health check | PARTIAL | Route exists, no caller. Discloses which env vars are set. |
| Background worker | PARTIAL | `worker/` has the FastAPI service, a Postgres job queue, yt-dlp, ffmpeg and faster-whisper, a Dockerfile and text tests. Schema includes transcription tables. `/api/transcription` enqueues and reports jobs, and the summarizer falls back to it when captions are missing. Not deployed: needs a container host. |
| Tests | PARTIAL | 20 Node unit tests pass. CI applies `schema.sql`, `routines.sql` and `security.sql` to a disposable Postgres. 11 worker helper tests pass. No React or E2E tests. |
| CI pipeline | PARTIAL | `.github/workflows/ci.yml` added (app, database and worker jobs). Written, not yet executed on GitHub. |

## UI surfaces

Every page exists and compiles. The production build passes. The public landing
page and the pricing page were checked in a real browser at 1440, 768 and
360 px (no horizontal overflow, readable text). Signed-in pages (dashboard,
remix, brand voice, history, admin, downloader) were not checked in a browser
because that needs a test Supabase project and a signed-in session, so each
stays PARTIAL until that pass.
