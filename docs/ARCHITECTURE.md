# Clario Architecture

Audited on 2026-12-19 from the repository. Nothing here is a guess about runtime
behavior. Every claim points at code.

## What Clario is

A Next.js 16 (App Router) SaaS workspace for creators. It summarizes content,
remixes it into platform formats, chats with an AI assistant, stores brand
voices, plans content on a calendar, and tracks usage and billing.

## Runtime and services

| Layer | Technology | Evidence |
|-------|-----------|----------|
| Web app | Next.js 16, React 18, TypeScript strict, Tailwind 3 | `package.json`, `tsconfig.json` |
| Hosting | Vercel | `vercel.json`, README |
| Database | Supabase PostgreSQL with Row Level Security | `supabase/schema.sql`, `routines.sql`, `security.sql` |
| Auth | Supabase Auth (PKCE, cookie sessions via `@supabase/ssr`) | `src/lib/supabase/*`, `src/app/auth/callback/route.ts` |
| AI | Groq SDK (`groq-sdk`) through `src/lib/ai-fallback.ts` | `package.json`, `src/lib/ai-fallback.ts` |
| Payments | Stripe Checkout, Billing Portal, webhooks | `src/lib/stripe.ts`, `src/app/api/stripe/*` |
| Rate limiting | One Upstash Redis limiter in middleware, in-process fallback only when Redis is absent | `src/lib/upstash-rate-limit.ts`, `middleware.ts` |
| YouTube | `youtubei.js` captions, Python worker for audio transcription | `src/lib/youtube-engine.ts`, `worker/` |
| Article parsing | JSDOM + Mozilla Readability | `src/lib/article-extractor.ts` |

The Python worker in `worker/` is the only non-JS service. It polls `transcription_jobs` in Postgres (a table-based queue) and stores transcripts in `transcripts`. There is no object storage.

## Request flow

```
Browser (client components)
  |
  |  Supabase session cookie
  v
middleware.ts  ->  rate limit (Upstash)  ->  origin check  ->  updateSession
  |
  v
App Router
  |-- (marketing) static pages
  |-- (auth) sign-in, sign-up, password reset
  |-- (app) authenticated pages, mostly client components
  |-- api/* route handlers
  |
  v
Supabase (RLS enforced with the user's JWT)     Groq API
  |
  v
PostgreSQL (profiles, histories, chat, brand voices, calendar, usage)
  ^
  |  transcription_jobs / transcripts
Python worker (yt-dlp + FFmpeg + faster-whisper, worker/)
```

Most app pages query Supabase directly from the browser with the
authenticated client. API routes call Groq and then write through the same
client. The Stripe webhook and cron endpoints use the service-role client.

## Data model (public schema, 22 tables)

- Identity and billing: `profiles`, `subscriptions`, `processed_webhook_events`
- Usage and analytics: `usage_tracking`, `api_rate_limits`
- AI outputs: `summarizer_history`, `ai_summaries`, `remix_history`,
  `repurpose_history`, `toolkit_results`
- Chat: `chat_sessions`, `chat_messages`
- Creator workflow: `brand_voices`, `calendar_events`, `comment_history`,
  `comment_templates`, `comment_queue`, `ai_memory`
- Worker queues and caches: `transcripts`, `transcription_jobs`,
  `download_history` (metadata only), `download_jobs`
- Views: `dashboard_stats`, `analytics_daily_usage`

RLS is enabled on every table. Policies scope rows by `user_id = auth.uid()`
except for service-role-only tables. DDL lives in `supabase/schema.sql`,
`routines.sql` and `security.sql`.

## API surface

29 route handlers under `src/app/api`. They fall into groups:

- AI generation: `summarize`, `remix`, `chat`, `youtube-analyze`,
  `creator-modes`, `ai/run`, `comments/generate`, `repurpose/generate`,
  `brand-voice/analyze`, `transcription`
- Ingestion: `youtube`, `fetch-url`
- Downloader: `download` (media jobs for the worker), `download/file` (signed direct streaming)
- Data: `brand-voice`, `brand-voice/activate`, `ai-memory`, `templates`,
  `queue`, `history` (unified feed), `usage`, `chat/history`, `dashboard-analytics`
- Billing: `stripe/create-checkout`, `stripe/portal`, `stripe/webhook`
- Operations: `health`, `keep-alive`, `cron/cleanup`, `admin/analytics` (admin only)
- Export: `summarize/export`

Several handlers have no caller in the UI. See `FEATURE_STATUS.md`.

## Security model

- RLS is the primary authorization boundary for user data.
- `SUPABASE_SERVICE_ROLE_KEY` is used only in server code
  (`src/lib/supabase/admin.ts`), never in the browser bundle.
- The Stripe webhook verifies the signature before writing.
- Cron endpoints require `CRON_SECRET`.
- `fetch-url` resolves DNS once, pins the address, re-validates every redirect
  hop, blocks private ranges, caps the body and times out.
- Profanity of trust: profile billing fields are guarded by
  `protect_profile_columns` and column grants. See `TECHNICAL_AUDIT.md`.

## Known architectural problems

1. Three overlapping repurposing implementations (`remix`, `repurpose/generate`,
   `ai/run` repurposer) plus an unused `creator-modes` route.
2. Two YouTube pipelines (`youtube` used, `youtube-analyze` unused).
3. ~~Two rate limiters~~ Fixed: routes no longer run their own limiter; `middleware.ts` is the single entry point.
4. Two sanitizers with the same regex approach.
5. Direct browser-to-database access for feature pages while equivalent API
   routes sit unused.
6. The worker exists (`worker/`) but is not deployed, so uncaptioned videos wait on a container host.
7. Database DDL lives in three files: `schema.sql`, `routines.sql`, `security.sql`.
