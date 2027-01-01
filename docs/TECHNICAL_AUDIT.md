# Clario Technical Audit

Audited on 2026-12-19. Severity: High, Medium, Low. Status: Fixed, Open, Blocked.
Evidence is a file and line, a command, or the name of the check that ran.

## High severity

### 1. Users could rewrite their own plan, quota and email
- **Evidence**: previously, profile update policy checked only `id = auth.uid()`, client update at `src/app/(app)/settings/profile-section.tsx`.
- **Impact**: free users could become Pro, reset their quota, or spoof `ADMIN_EMAIL` to skip limits.
- **Status**: **Fixed** in `supabase/routines.sql` (`protect_profile_columns`) and `supabase/security.sql` (column grants).
- **Deployment**: apply `routines.sql` and `security.sql` on the live database if not already present.

### 2. Usage limits were racy and partly ignored
- **Evidence**: `src/app/api/summarize/route.ts:445-451` checked a counter, generated, then called `increment_usage` without awaiting it (`:510`). Same pattern in chat, remix, creator-modes and youtube-analyze. `ai/run`, `comments/generate` and `repurpose/generate` had no limit check at all.
- **Impact**: concurrent requests could exceed the monthly plan, failed requests consumed nothing, and three paid AI routes were unmetered.
- **Status**: **Fixed**. `reserve_usage` locks the profile row, checks and records atomically. `release_usage` refunds failures and is service-role only. All AI routes call `src/lib/usage-gate.ts`. Verified by SQL assertions 7, 8, 12 and 13.

### 3. Fabricated YouTube transcripts
- **Evidence**: `src/lib/youtube-engine.ts` (before this work) fell back to a "stub" transcript built from the title and channel, and to a scraped page description. The summarizer then summarized it as real content.
- **Impact**: AI output presented as a video summary without any transcript.
- **Status**: **Fixed**. The stub and description paths are removed. The engine returns `method: "unavailable"` with a reason, and both routes return a clear 422. No Whisper fallback exists yet (Blocked on worker hosting).

## Medium severity

### 4. SECURITY DEFINER RPCs trusted a caller supplied user id
- Quota RPCs once trusted a caller-supplied user id. **Fixed**: `reserve_usage` in `routines.sql` checks `auth.uid()`; the unused `increment_usage`/`check_rate_limit` wrappers were removed.

### 5. Cron auth bypass when `CRON_SECRET` is unset
- `src/app/api/cron/cleanup/route.ts` compared against `Bearer undefined`. **Fixed**: the route rejects when the secret is missing.

### 6. Open redirect after sign-in
- `src/app/(auth)/sign-in/page.tsx` pushed a query-string redirect, and the OAuth `next` parameter was unencoded. **Fixed**: only single-slash local paths are accepted and `next` is encoded.

### 7. Chat accepted any conversation id
- `src/app/api/chat/route.ts` wrote messages into any session id. **Fixed**: ownership is checked before the AI call, and the RLS insert policy now requires an owned session (assertion 9).

### 8. Remix history was never written and brand voice came from the client
- `remix_history` was unused, and the client sent the brand voice text, which let a user apply any voice regardless of plan.
- **Fixed**: `api/remix` now reads the active voice from `brand_voices` for the signed-in user and writes each result to `remix_history` with the voice id. Plan format gating (3 free vs 10 pro) is enforced in the API and reflected in the UI.

### 9. Analytics aggregation is inaccurate
- The route grouped dates with `toLocaleDateString` (locale and timezone dependent, no year) and counted only 5 of 16 event types.
- **Fixed**: deterministic UTC day keys shared by aggregation and the 30 day series, every event type counted with a display label, and internal error messages no longer returned to the client. An admin cross-user view now exists at `/admin` (`api/admin/analytics`). Still **Open**: history tables remain a second source of truth.

### 10. Prompt injection is not mitigated
- Fetched pages and transcripts were concatenated into prompts without delimiters or data-only instructions.
- **Mitigated** in `summarize`, `remix` and `youtube-analyze` with `src/lib/prompt-guard.ts` (untrusted tags plus a data-only rule). Chat history handling is still **Open**.

### 11. Rate limiting is duplicated and spoofable
- Upstash limiting runs in `middleware.ts` while routes used an in-process limiter. **Fixed (part)**: all route-level in-process limiters were removed, so one Upstash-backed limiter runs in `middleware.ts` (in-process fallback only when Redis is not configured). Still **Open**: the client IP is taken from the first `X-Forwarded-For` value, which a client can spoof. Behind Vercel the left-most value is client-controlled; use the platform-provided IP header or strip untrusted hops.

### 12. Pricing promises do not match the product
- The pricing page advertised 1 vs 3 brand voices, 3 vs 10 remix formats and Notion or Google Docs export. **Fixed**: brand voices and remix formats are now enforced, the unimplemented export and image prompt claims were removed from the pricing page and landing page, and the model FAQ answer is current.

## Low severity

| # | Finding | Evidence | Status |
|---|---------|----------|--------|
| 13 | CSP allows `unsafe-inline` and `unsafe-eval` in script-src | `next.config.ts:79` | Open |
| 14 | SSRF guard missed reserved ranges (CGNAT, TEST-NET, 6to4, NAT64) | `src/lib/public-url.ts` (before) | **Fixed**, unit tested |
| 15 | Export filename embedded unescaped in Content-Disposition | `api/summarize/export/route.ts:34-48` | **Fixed**: filename is restricted to `[a-zA-Z0-9._-]` and capped at 100 characters |
| 16 | Health endpoint discloses which env vars are set | `api/health/route.ts:43-56` | Open |
| 17 | Origin check allows missing headers | `middleware.ts:11-37` | Partly fixed: unused `src/lib/csrf.ts` deleted. Requests with no `Origin` or `Referer` header are still allowed, Open |
| 18 | Two sanitizers with the same regex approach | `src/lib/sanitize.ts`, `src/lib/input-validation.ts` | Open |
| 8 routes | API routes with no caller, 3 overlapping repurposing routes | see `ARCHITECTURE.md` | Open |

## Structural findings

- **SQL layout.** Final DDL is three files: `schema.sql` (tables/indexes/views), `routines.sql` (functions/triggers), `security.sql` (RLS/policies/grants). `schema.sql` still drops tables for fresh installs only.
- **No tests.** `tests/` was empty. **Partly fixed**: 20 Node unit tests and 11 worker helper tests, plus CI smoke applies the three SQL files to a disposable Postgres.
- **No CI.** No workflow was found. **Fixed**: `.github/workflows/ci.yml` runs the app, database and worker jobs. Not yet executed on GitHub.
- **No worker.** Transcription could only run inside short-lived serverless requests. **Fixed in code**: `worker/` (yt-dlp, FFmpeg, faster-whisper, Postgres queue) plus `/api/transcription`. Not deployed: needs a container host.
- **Stale model ids.** Routes hardcoded `llama-3.3-70b-versatile`, which Groq now lists as Enterprise-only (checked 2026-12-18). **Fixed**: the calls use the default `openai/gpt-oss-120b` through one fallback layer.

## What was not checked

- The live database state (no credentials in this session).
- Dependency advisories for exact versions.
- Git history for committed secrets. `.env.local` exists locally and is covered by `.gitignore`.
- Runtime behavior in a browser, because that needs a test Supabase project and running servers.
