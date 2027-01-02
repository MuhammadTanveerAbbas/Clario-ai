<a id="top"></a>

<div align="center">

<img src="public/Clario.png" alt="Clario logo" width="80" height="80">

<h1>Clario</h1>

<p><strong>AI content workspace for creators and teams</strong></p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16.3.8-181717?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16.3.8">
  <img src="https://img.shields.io/badge/React-18.3.1-181717?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18.3.1">
  <img src="https://img.shields.io/badge/TypeScript-5.9.3-181717?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript 5.9.3">
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4.19-181717?style=flat-square&logo=tailwindcss&logoColor=06B6D4" alt="Tailwind CSS 3.4.19">
  <img src="https://img.shields.io/badge/Supabase-2.105.1-181717?style=flat-square&logo=supabase&logoColor=3FCF8E" alt="Supabase JavaScript SDK 2.105.1">
  <img src="https://img.shields.io/badge/Stripe-20.4.1-181717?style=flat-square&logo=stripe&logoColor=635BFF" alt="Stripe 20.4.1">
  <img src="https://img.shields.io/badge/Groq_SDK-0.37.0-181717?style=flat-square&logo=groq&logoColor=F55036" alt="Groq SDK 0.37.0">
  <a href="https://github.com/MuhammadTanveerAbbas/Clario-ai/actions"><img src="https://img.shields.io/github/actions/workflow/status/MuhammadTanveerAbbas/Clario-ai/ci.yml?branch=main&style=flat-square" alt="Build status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/MuhammadTanveerAbbas/Clario-ai?style=flat-square" alt="License"></a>
</p>

<p>
  <a href="https://clario-hub.vercel.app"><img src="https://img.shields.io/badge/Live_app-00C7B7?style=for-the-badge&logo=vercel&logoColor=white" alt="Live app"></a>
</p>

<a href="https://clario-hub.vercel.app"><img src="docs/images/og.png" alt="Clario: AI content workspace for creators and teams" width="100%"></a>

<p>
  <a href="#features"><img src="https://api.iconify.design/lucide/sparkles.svg?color=%23D97706" width="14" height="14" alt=""> Features</a> ·
  <a href="#setup"><img src="https://api.iconify.design/lucide/rocket.svg?color=%23EF4444" width="14" height="14" alt=""> Setup</a> ·
  <a href="#usage"><img src="https://api.iconify.design/lucide/mouse-pointer-click.svg?color=%2316A34A" width="14" height="14" alt=""> Usage</a> ·
  <a href="#architecture"><img src="https://api.iconify.design/lucide/network.svg?color=%230891B2" width="14" height="14" alt=""> Architecture</a> ·
  <a href="#structure"><img src="https://api.iconify.design/lucide/folder-tree.svg?color=%230284C7" width="14" height="14" alt=""> Structure</a> ·
  <a href="#deployment"><img src="https://api.iconify.design/lucide/cloud-upload.svg?color=%230284C7" width="14" height="14" alt=""> Deployment</a>
</p>

</div>

<a id="overview"></a>

## <img src="https://api.iconify.design/lucide/info.svg?color=%230284C7" width="22" height="22" alt=""> Overview

**Problem:** creators publish the same idea on several platforms that each need a different format, so every post starts from scratch.

**Solution:** Clario takes pasted text, a public article URL, or a YouTube link, sends it through Groq models, and returns summaries, platform remixes, chat replies, comments, and brand voice drafts in one workspace with saved history and metered usage.

> [!NOTE]
> Status: active development. Last verified on December 31, 2026 at version 3.0.0.

<a id="features"></a>

## <img src="https://api.iconify.design/lucide/sparkles.svg?color=%23D97706" width="22" height="22" alt=""> Features

| Feature | What you can do | What you get |
|---|---|---|
| <img src="https://api.iconify.design/lucide/file-text.svg?color=%230284C7" width="14" height="14" alt=""> **Summarizer** | Paste text, an article URL, or a YouTube link and pick a mode | Structured summary saved to history |
| <img src="https://api.iconify.design/lucide/layers.svg?color=%23EA580C" width="14" height="14" alt=""> **Remix Studio** | Turn one input into platform formats | Up to 10 formats on Pro (3 on Free), saved to remix history |
| <img src="https://api.iconify.design/lucide/message-circle.svg?color=%230D9488" width="14" height="14" alt=""> **AI Chat** | Ask a creator-focused assistant and keep sessions | Saved chat sessions and messages in history |
| <img src="https://api.iconify.design/lucide/audio-waveform.svg?color=%23DB2777" width="14" height="14" alt=""> **Brand Voice** | Analyze a writing sample and activate a voice | Saved voices (1 on Free, 3 on Pro) applied to remixes and drafts |
| <img src="https://api.iconify.design/lucide/message-square.svg?color=%23B45309" width="14" height="14" alt=""> **Comment Generator** | Generate comments with tone and length controls | Copyable comments saved to comment history |
| <img src="https://api.iconify.design/lucide/refresh-cw.svg?color=%2315803D" width="14" height="14" alt=""> **Repurpose** | Turn existing content into new angles and formats | Repurposed drafts saved to history |
| <img src="https://api.iconify.design/lucide/wrench.svg?color=%230369A1" width="14" height="14" alt=""> **Toolkit** | Run Angle Finder, Bio Builder, Hook Generator, Repurposer, and Image Prompt | Results saved per tool with recent runs |
| <img src="https://api.iconify.design/lucide/download.svg?color=%23DC2626" width="14" height="14" alt=""> **Downloader** | Fetch direct images, PDFs, files, or media through the worker | Streamed download, metadata-only history, files never stored |
| <img src="https://api.iconify.design/lucide/calendar-days.svg?color=%230F766E" width="14" height="14" alt=""> **Workspace tools** | Plan with Calendar, Templates, Queue, and AI Memory | Saved rows in Supabase tied to your account |
| <img src="https://api.iconify.design/lucide/bar-chart-2.svg?color=%232563EB" width="14" height="14" alt=""> **Dashboard and analytics** | Track requests, plan, activity, and feature mix | Live charts plus admin-only cross-user view gated by `ADMIN_EMAIL` |
| <img src="https://api.iconify.design/lucide/credit-card.svg?color=%2315803D" width="14" height="14" alt=""> **Billing** | Upgrade to Pro, manage billing, cancel | Stripe Checkout, Billing Portal, and signed idempotent webhooks |
| <img src="https://api.iconify.design/lucide/mic.svg?color=%23C2410C" width="14" height="14" alt=""> **YouTube transcription** | Summarize videos that have captions, or queue captionless videos | Real captions via `youtubei.js` or a transcript from the Python worker |

<a id="setup"></a>

## <img src="https://api.iconify.design/lucide/rocket.svg?color=%23EF4444" width="22" height="22" alt=""> Setup

**You need:** Node.js 20.9 or newer (CI uses Node 22), pnpm 9.15.9, a Supabase project, a Groq API key, and optionally a Stripe account plus a Python 3.12 host for the worker.

```bash
git clone https://github.com/MuhammadTanveerAbbas/Clario-ai.git
cd Clario-ai
pnpm install
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Required | Where to get it | Browser safe |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Yes | Your local or production URL, no trailing slash | Yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project Settings, API | Yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase project Settings, API | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase project Settings, API, server side only | No |
| `GROQ_API_KEY` | Yes | console.groq.com keys | No |
| `GROQ_API_KEY_1`, `_2`, `_3` | No | Extra Groq keys for rotation | No |
| `STRIPE_SECRET_KEY` | Yes for billing | Stripe Dashboard, test or live secret key | No |
| `STRIPE_WEBHOOK_SECRET` | Yes for billing | Stripe webhook endpoint signing secret | No |
| `STRIPE_PRICE_PRO_MONTHLY` | Yes for billing | Stripe price ID for the $19 monthly Pro price | No |
| `STRIPE_PRICE_PRO_ANNUAL` | Yes for billing | Stripe price ID for the $180 yearly Pro price | No |
| `STRIPE_BILLING_PORTAL_CONFIGURATION_ID` | No | Stripe Billing Portal configuration ID | No |
| `ADMIN_EMAIL` | No | Email that unlocks `/admin` and bypasses limits | No |
| `WORKER_PUBLIC_URL` | No | Public URL of the Python worker | No |
| `DOWNLOAD_LINK_SECRET` | No | Secret that signs direct download links, falls back to `WORKER_SHARED_SECRET` | No |
| `WORKER_SHARED_SECRET` | No | Shared secret matching the worker config | No |
| `UPSTASH_REDIS_REST_URL` | No | Upstash Redis REST endpoint | No |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash Redis REST token | No |
| `RATE_LIMIT_API_MAX`, `RATE_LIMIT_API_WINDOW` | No | General API limit and window in seconds | No |
| `RATE_LIMIT_AUTH_MAX`, `RATE_LIMIT_AUTH_WINDOW` | No | Auth limit and window in seconds | No |
| `CRON_SECRET` | No | Shared secret for cleanup and keep-alive routes | No |

> [!WARNING]
> Never commit `.env.local` or expose a secret key to the browser. Only variables prefixed with `NEXT_PUBLIC_` reach client code.

Prepare services:

1. Supabase SQL Editor, in order: `supabase/schema.sql`, `supabase/routines.sql`, `supabase/security.sql`. `schema.sql` drops all app tables first, so never run it on a live database with data.
2. Supabase Auth URL Configuration: set Site URL to your production URL and add `<production-url>/auth/callback*` and `http://localhost:3000/auth/callback*`.
3. Stripe: create a recurring Product with a $19 monthly price and a $180 yearly price, add a webhook endpoint at `<production-url>/api/stripe/webhook` with the events listed under Deployment, and copy the IDs into `.env.local`.

Then start the app:

```bash
pnpm dev
```

Open `http://localhost:3000`. You should see the Clario landing page and can sign up, pick a tool, and run a request.

<details>
<summary><strong>All commands</strong></summary>

| Command | What it does |
|---|---|
| `pnpm dev` | Starts local development on port 3000 |
| `pnpm build` | Creates the production build |
| `pnpm start` | Serves the production build |
| `pnpm lint` | Runs TypeScript and ESLint |
| `pnpm typecheck` | Runs `tsc --noEmit` |
| `pnpm test` | Runs the Node unit tests in `tests/` with `node --test` |

</details>

<details>
<summary><strong>Troubleshooting</strong></summary>

| Problem | Cause | Fix |
|---|---|---|
| `GET /` returns 404 in dev after a production build | Stale `.next` output | Stop the dev server, delete `.next`, and run `pnpm dev` again |
| Hydration mismatch mentioning `cz-shortcut-listen` | A browser extension adds that attribute to `<body>` | Check in incognito or disable extensions |
| `Port 3000 already in use` | Another process is running | Run `PORT=3100 pnpm dev` |
| Downloader media tab says the worker URL is missing | `WORKER_PUBLIC_URL` is unset | Set it and deploy `worker/`, direct image, PDF, and file links still work without it |
| `Missing STRIPE_SECRET_KEY environment variable` | Billing variable is empty | Add the key to `.env.local` and restart the dev server |
| Sign-in callback fails with a redirect error | Supabase redirect list does not include the host | Add `<url>/auth/callback*` to Supabase Redirect URLs |

</details>

<a id="usage"></a>

## <img src="https://api.iconify.design/lucide/mouse-pointer-click.svg?color=%2316A34A" width="22" height="22" alt=""> Usage

1. Sign up or sign in at `/sign-up` or `/sign-in`.
2. Pick a tool such as Summarizer, Remix Studio, Chat, Toolkit, or Downloader, paste input, and run the request.
3. Read the result in place. It is saved to your history and counts against the monthly plan limit.
4. Open Settings to manage your profile, open the billing portal, or upgrade to Pro.

<a id="architecture"></a>

## <img src="https://api.iconify.design/lucide/network.svg?color=%230891B2" width="22" height="22" alt=""> Architecture

```mermaid
flowchart LR
    U["User"] --> A["Next.js App Router"]
    A --> S["Server routes and middleware"]
    S --> D[("Supabase Postgres with RLS")]
    S --> G["Groq API"]
    S --> P["Stripe API"]
    S --> W["Python worker"]
    W --> D
```

| Area | Tool and version | Role |
|---|---|---|
| Framework | Next.js 16.3.8 | App Router pages, route handlers, metadata routes |
| Language | TypeScript 5.9.3, React 18.3.1 | Typed server and client code |
| UI | Tailwind CSS 3.4.19, lucide-react 0.475.0 | Styling and icons |
| Data | Supabase JS 2.105.1, `@supabase/ssr` 0.5.2 | Postgres, Auth PKCE, Row Level Security |
| AI | Groq SDK 0.37.0 | Chat, summaries, remixes, comments, toolkit tasks |
| Payments | Stripe 20.4.1 | Checkout, Billing Portal, webhooks |
| Rate limiting | `@upstash/ratelimit` 2.0.8, `@upstash/redis` 1.38.0 | Shared limiter in middleware, in-process fallback without Redis |
| Media worker | Python 3.12, FastAPI, yt-dlp, FFmpeg, faster-whisper | Captionless transcription and worker media downloads |

**Security:** access is enforced by RLS policies in `supabase/security.sql` and column grants that stop users from updating their own plan or quota. AI routes reserve usage through the Postgres `reserve_usage` function before calling Groq. Service role, Stripe, Groq, and worker secrets stay server side. Stripe webhook signatures are verified and event IDs are stored in `processed_webhook_events` for idempotency. URL fetches and downloads are checked against private address ranges by `src/lib/public-fetch.ts`. Security headers and CSP are set in `next.config.ts`.

<a id="structure"></a>

## <img src="https://api.iconify.design/lucide/folder-tree.svg?color=%230284C7" width="22" height="22" alt=""> Structure

```text
Clario-ai/
├── .env.example                     Required and optional environment variable names
├── .github/workflows/ci.yml         App, database, and worker CI jobs
├── .gitignore                       Ignored build, dependency, env, and cache files
├── LICENSE                          MIT license
├── README.md                        Project documentation
├── assets/
│   ├── Cantarell-Regular.ttf        Body font for the app and social card
│   └── Fraunces-Regular.ttf         Display font for the app and social card
├── components.json                  shadcn/ui generator configuration
├── docs/
│   ├── ARCHITECTURE.md              Runtime layers, data model, and request flow
│   ├── DEVELOPMENT.md               Developer tooling and MCP notes
│   ├── FEATURE_STATUS.md            Feature verification status table
│   ├── TECHNICAL_AUDIT.md           Security and correctness audit notes
│   ├── TEST_REPORT.md               Recorded check results and gaps
│   └── images/og.png                Social card copy used by this README
├── empty-module.ts                  Empty alias target for canvas in Turbopack
├── vercel.json                      Vercel project name
├── eslint.config.mjs                ESLint flat configuration
├── middleware.ts                    Rate limit, origin check, Supabase session refresh
├── next.config.ts                   Headers, CSP, image, and build configuration
├── package.json                     Scripts and dependencies
├── pnpm-lock.yaml                   Locked dependency tree
├── pnpm-workspace.yaml              Workspace packages and allowBuilds list
├── postcss.config.mjs               PostCSS Tailwind plugin configuration
├── tailwind.config.ts               Theme tokens and Tailwind content paths
├── tsconfig.json                    TypeScript paths and compiler options
├── public/
│   ├── Clario.png                   App logo, Apple icon, and manifest icon
│   ├── dashboard-preview.svg        Landing page product preview image
│   ├── favicon-32x32.png            32px favicon
│   ├── favicon.ico                  Multi-size favicon
│   ├── favicon.svg                  SVG favicon
│   ├── llms.txt                     LLM-facing product summary and key links
│   ├── manifest.json                Web app manifest
│   └── sw.js                        No-op service worker that clears old caches
├── supabase/
│   ├── schema.sql                   Drops, 22 tables, indexes, 2 views
│   ├── routines.sql                 8 functions and updated_at and guard triggers
│   └── security.sql                 RLS enablement, 30 policies, and grants
├── src/
│   ├── app/
│   │   ├── (app)/
│   │   │   ├── admin/page.tsx        Admin-only cross-user analytics page
│   │   │   ├── ai-memory/page.tsx    AI memory list and editor
│   │   │   ├── brand-voice/page.tsx  Brand voice manager and sample analysis
│   │   │   ├── calendar/page.tsx     Content calendar CRUD
│   │   │   ├── chat/page.tsx         AI chat with sessions and history
│   │   │   ├── comments/page.tsx     Comment generator
│   │   │   ├── dashboard/page.tsx    Usage, plan, and activity dashboard
│   │   │   ├── downloader/page.tsx   Direct and worker media downloader
│   │   │   ├── history/page.tsx      Unified history feed
│   │   │   ├── layout.tsx            Auth guard, noindex metadata, app shell
│   │   │   ├── queue/page.tsx        Comment queue manager
│   │   │   ├── remix/page.tsx        Remix Studio format picker and results
│   │   │   ├── repurpose/page.tsx    Repurpose tool
│   │   │   ├── settings/
│   │   │   │   ├── appearance-section.tsx  Appearance controls
│   │   │   │   ├── billing-section.tsx     Checkout and billing portal actions
│   │   │   │   ├── page.tsx                Settings page composition
│   │   │   │   ├── preferences-section.tsx User preferences
│   │   │   │   ├── privacy-section.tsx     Export and delete data actions
│   │   │   │   ├── profile-section.tsx     Profile form
│   │   │   │   └── security-section.tsx    Password and session controls
│   │   │   ├── summarizer/page.tsx   Text, URL, and YouTube summarizer
│   │   │   ├── summarizer/youtube/page.tsx  YouTube summarizer route
│   │   │   ├── templates/page.tsx    Prompt template library
│   │   │   └── toolkit/
│   │   │       ├── angle-finder/page.tsx    Angle Finder
│   │   │       ├── bio-builder/page.tsx     Bio Builder
│   │   │       ├── hook-generator/page.tsx  Hook Generator
│   │   │       ├── image-prompt/page.tsx    Image Prompt
│   │   │       └── repurposer/page.tsx      Repurposer
│   │   ├── (auth)/
│   │   │   ├── forgot-password/page.tsx  Password reset request
│   │   │   ├── layout.tsx                Noindex layout for auth pages
│   │   │   ├── reset-password/page.tsx   New password form
│   │   │   ├── sign-in/page.tsx          Email and OAuth sign in
│   │   │   └── sign-up/page.tsx          Account creation
│   │   ├── (marketing)/
│   │   │   ├── about/page.tsx        About, pricing, privacy, and contact answers
│   │   │   ├── layout.tsx            Marketing navbar and footer wrapper
│   │   │   ├── page.tsx              Landing page
│   │   │   ├── pricing/layout.tsx    Pricing metadata
│   │   │   ├── pricing/page.tsx      Plan table, FAQ, and checkout actions
│   │   │   ├── privacy/layout.tsx    Privacy metadata
│   │   │   ├── privacy/page.tsx      Privacy policy
│   │   │   ├── refund/layout.tsx     Refund metadata
│   │   │   ├── refund/page.tsx       Refund policy
│   │   │   ├── terms/layout.tsx      Terms metadata
│   │   │   └── terms/page.tsx        Terms of service
│   │   ├── api/
│   │   │   ├── admin/analytics/route.ts      Admin-only metrics
│   │   │   ├── ai-memory/route.ts            AI memory CRUD
│   │   │   ├── ai/run/route.ts               Shared toolkit AI runner
│   │   │   ├── brand-voice/activate/route.ts Activate a brand voice
│   │   │   ├── brand-voice/analyze/route.ts  Analyze a writing sample
│   │   │   ├── brand-voice/route.ts          Brand voice CRUD
│   │   │   ├── chat/history/route.ts         Chat session and message history
│   │   │   ├── chat/route.ts                 Chat reply and message save
│   │   │   ├── comments/generate/route.ts    Comment generation
│   │   │   ├── creator-modes/route.ts        Creator mode generation
│   │   │   ├── cron/cleanup/route.ts         Usage reset and rate-limit cleanup
│   │   │   ├── dashboard-analytics/route.ts  Dashboard aggregates
│   │   │   ├── download/file/route.ts        Signed direct file stream
│   │   │   ├── download/route.ts             Worker media job create and status
│   │   │   ├── fetch-url/route.ts            SSRF-guarded page fetch and extraction
│   │   │   ├── health/route.ts               Config and database health probe
│   │   │   ├── history/route.ts              Unified history feed
│   │   │   ├── keep-alive/route.ts           Cron database ping
│   │   │   ├── queue/route.ts                Comment queue CRUD
│   │   │   ├── remix/route.ts                Multi-format remix generation
│   │   │   ├── repurpose/generate/route.ts   Repurpose generation
│   │   │   ├── stripe/create-checkout/route.ts Checkout session creation
│   │   │   ├── stripe/portal/route.ts        Billing portal session
│   │   │   ├── stripe/webhook/route.ts       Signed idempotent webhook
│   │   │   ├── summarize/export/route.ts     Markdown and text export
│   │   │   ├── summarize/route.ts            Text, URL, and YouTube summarization
│   │   │   ├── templates/route.ts            Prompt template CRUD
│   │   │   ├── transcription/route.ts        Transcription job enqueue and status
│   │   │   ├── usage/route.ts                Current usage and plan
│   │   │   ├── youtube-analyze/route.ts      YouTube content analysis
│   │   │   └── youtube/route.ts              YouTube metadata and transcript lookup
│   │   ├── auth/callback/route.ts    Supabase code exchange and next redirect
│   │   ├── base.css                  Base element styles and reduced motion
│   │   ├── error.tsx                 Route error boundary
│   │   ├── global-error.tsx          Root error boundary
│   │   ├── globals.css               Tailwind layers, scrollbars, and token imports
│   │   ├── layout.tsx                Metadata, fonts, JSON-LD, providers
│   │   ├── not-found.tsx             404 page with a home link
│   │   ├── opengraph-image.tsx       1200 x 630 social card
│   │   ├── robots.ts                 Generated robots.txt
│   │   ├── sitemap.ts                Generated public sitemap
│   │   ├── tokens.css                Spacing, type, color, and icon tokens
│   │   └── twitter-image.tsx         Reuses the Open Graph image
│   ├── components/
│   │   ├── GradientASCII.css         Animated ASCII background styles
│   │   ├── GradientASCII.jsx         Animated ASCII hero background
│   │   ├── analytics-charts.tsx      Usage and feature mix charts
│   │   ├── layout/app-app-shell.tsx  App sidebar, navbar, and content frame
│   │   ├── layout/app-navbar.tsx     Top bar with page meta and menu
│   │   ├── layout/app-sidebar.tsx    Grouped navigation sidebar
│   │   ├── layout/page.tsx           Shared page header wrapper
│   │   ├── layout/topbar-user-menu.tsx Avatar and account menu
│   │   ├── markdown-renderer.tsx     Markdown with GFM and syntax highlight
│   │   ├── marketing/MktFooter.tsx   Footer with Built by Tanveer credit
│   │   ├── marketing/MktNav.tsx      Marketing navbar with auth actions
│   │   ├── providers/client-providers.tsx Client provider wrapper
│   │   ├── toolkit-runner.tsx        Shared UI for the five toolkit tools
│   │   └── ui/
│   │       ├── alert-dialog.tsx      Confirmation dialog primitive
│   │       ├── avatar.tsx            Avatar primitive
│   │       ├── badge.tsx             Badge primitive
│   │       ├── button.tsx            Button primitive with variants
│   │       ├── input.tsx             Input primitive
│   │       ├── label.tsx             Label primitive
│   │       ├── loading-page.tsx      Shared loading screen
│   │       ├── safari.tsx            Browser frame preview component
│   │       ├── textarea.tsx          Textarea primitive
│   │       ├── toast.tsx             Toast primitive
│   │       └── toaster.tsx           Toast renderer
│   ├── config/
│   │   ├── downloads.ts              Download size cap and content type checks
│   │   ├── plans.ts                  Free and Pro limits and Stripe price IDs
│   │   └── toolkit.ts                Toolkit task name map shared by UI and API
│   ├── contexts/
│   │   ├── AuthContext.tsx           Supabase auth state and sign out
│   │   └── SidebarContext.tsx        Sidebar collapsed and mobile state
│   ├── hooks/
│   │   └── use-toast.ts              Toast state hook
│   ├── lib/
│   │   ├── ai-fallback.ts            Groq client, model discovery, fallback and retries
│   │   ├── article-extractor.ts      Readability extraction with JSDOM
│   │   ├── billing.ts                Stripe status, period, and profile sync helpers
│   │   ├── download-token.ts         HMAC signed download links
│   │   ├── http-text.ts              Content-length and stream size guard
│   │   ├── input-validation.ts       Text sanitizer and length checks
│   │   ├── markdown-components.tsx   Markdown component overrides
│   │   ├── prompt-guard.ts           Untrusted content wrapping for prompts
│   │   ├── public-fetch.ts           DNS-pinned fetch that blocks private addresses
│   │   ├── public-url.ts             URL parsing and blocked IP range checks
│   │   ├── sanitize.ts               Plain text, URL, and HTML sanitizers
│   │   ├── security-config.ts        Cookie and session config
│   │   ├── seo.ts                    Shared Open Graph and X metadata helper
│   │   ├── stripe.ts                 Lazy Stripe client
│   │   ├── supabase/
│   │   │   ├── admin.ts              Service role client for server-only writes
│   │   │   ├── client.ts             Browser Supabase client
│   │   │   ├── middleware.ts         Cookie session refresh for requests
│   │   │   └── server.ts             Server component and route client
│   │   ├── transcript.ts             Caption entity decode and paragraph formatting
│   │   ├── upstash-rate-limit.ts     Shared rate limiter with in-process fallback
│   │   ├── usage-gate.ts             Reserve and release usage through Postgres RPC
│   │   ├── utils.ts                  clsx and tailwind-merge helper
│   │   ├── youtube-engine.ts         Caption track and Innertube transcript fetch
│   │   └── youtube-url.ts            YouTube video ID extraction
│   ├── middleware/
│   │   └── rate-limit.ts             In-process fallback rate limiter
│   └── types/
│       └── supabase.ts               Database table and RPC types
├── tests/
│   ├── billing.test.mjs              Billing helper unit tests
│   ├── plans.test.mjs                Plan limit unit tests
│   ├── public-url.test.mjs           URL and private address guard tests
│   └── transcript.test.mjs           Transcript and YouTube URL helper tests
└── worker/
    ├── .env.example                  Worker database, secret, Whisper, and limit env names
    ├── Dockerfile                    Worker container image
    ├── README.md                     Worker setup, model choice, and deployment notes
    ├── requirements.txt              Runtime Python dependencies
    ├── requirements-dev.txt          Test dependency
    ├── app/
    │   ├── __init__.py               Package marker
    │   ├── api.py                    Health, job status, and signed download endpoints
    │   ├── config.py                 Environment settings loader
    │   ├── db.py                     Job claim, update, and lookup queries
    │   ├── download.py               yt-dlp media formats, checks, and token checks
    │   ├── text.py                   Transcript text, language, and duration helpers
    │   ├── transcribe.py             Audio download and faster-whisper transcription
    │   └── worker.py                 Queue loop for download and transcription jobs
    └── tests/
        ├── test_download.py          Download format and token helper tests
        └── test_text.py              Transcript text helper tests
```

### <img src="https://api.iconify.design/lucide/file-code.svg?color=%23EA580C" width="18" height="18" alt=""> Key files

| File | What it does | Why it exists | How it connects |
|---|---|---|---|
| `next.config.ts` | Sets security headers, CSP, image formats, Turbopack canvas alias, and `agentRules: false` | Central runtime hardening and build behavior | Read by Next.js at build and serve time |
| `middleware.ts` | Limits requests, rejects cross-origin writes, refreshes the Supabase session | One entry point for request safety | Calls `src/lib/upstash-rate-limit.ts` and `src/lib/supabase/middleware.ts` |
| `src/app/layout.tsx` | Defines metadata, fonts, Organization, WebSite, and SoftwareApplication JSON-LD | Shared head and document shell | Wraps every route |
| `src/lib/usage-gate.ts` | Reserves and releases monthly usage before AI calls | Prevents parallel requests from overspending quota | Calls `reserve_usage` and `release_usage` in `supabase/routines.sql`, used by AI routes |
| `src/lib/billing.ts` | Maps Stripe statuses and periods, syncs subscriptions and profiles | Keeps billing logic pure and testable | Used by the three Stripe routes and `tests/billing.test.mjs` |
| `src/lib/ai-fallback.ts` | Creates Groq clients, discovers models, retries and falls back | Keeps AI calls resilient to model or key failures | Used by all AI route handlers |
| `src/lib/public-fetch.ts` | Resolves DNS, pins public addresses, blocks private ranges | Stops SSRF on user supplied URLs | Used by `fetch-url` and `download/file` routes with `public-url.ts` |
| `supabase/schema.sql` | Drops and recreates 22 tables, indexes, and 2 views | Single schema definition | Applied first, then `routines.sql` and `security.sql` |
| `supabase/routines.sql` | Defines 8 functions and triggers for usage, profiles, and brand voices | Keeps quota and guards atomic in Postgres | Called by API routes through RPC |
| `supabase/security.sql` | Enables RLS, creates 30 policies, and sets column grants | Enforces per-user isolation and blocks plan tampering | Applied last, relied on by every Supabase query |
| `worker/app/worker.py` | Claims download and transcription jobs and runs them | Long Whisper and yt-dlp work cannot fit serverless limits | Talks to the same Postgres queue the API writes |
| `.github/workflows/ci.yml` | Runs app checks, applies SQL files to disposable Postgres, compiles and tests the worker | Catches regressions on push and pull request | Uses `pnpm`, `psql`, and `pytest` |

<a id="tech-stack"></a>

## <img src="https://api.iconify.design/lucide/layers.svg?color=%233B82F6" width="22" height="22" alt=""> Tech stack

| Tool | Role |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://api.iconify.design/simple-icons/nextdotjs.svg?color=%23FFFFFF"><img src="https://api.iconify.design/simple-icons/nextdotjs.svg?color=%23000000" width="20" height="20" alt=""></picture> **Next.js 16.3.8** | App Router pages, route handlers, metadata images |
| <img src="https://api.iconify.design/simple-icons/react.svg?color=%2361DAFB" width="20" height="20" alt=""> **React 18.3.1** | Client and server components |
| <img src="https://api.iconify.design/simple-icons/typescript.svg?color=%233178C6" width="20" height="20" alt=""> **TypeScript 5.9.3** | Typed application code |
| <img src="https://api.iconify.design/simple-icons/tailwindcss.svg?color=%2306B6D4" width="20" height="20" alt=""> **Tailwind CSS 3.4.19** | Utility styling and tokens |
| <img src="https://api.iconify.design/simple-icons/supabase.svg?color=%233FCF8E" width="20" height="20" alt=""> **Supabase 2.105.1** | Postgres, Auth PKCE, Row Level Security |
| <img src="https://api.iconify.design/simple-icons/stripe.svg?color=%23635BFF" width="20" height="20" alt=""> **Stripe 20.4.1** | Checkout, Billing Portal, webhooks |
| <img src="https://api.iconify.design/logos/groq.svg" width="20" height="20" alt=""> **Groq SDK 0.37.0** | Model inference with model discovery and fallback |

<a id="how-it-works"></a>

## <img src="https://api.iconify.design/lucide/workflow.svg?color=%230D9488" width="22" height="22" alt=""> How it works

1. **Request check:** `middleware.ts` applies the shared rate limit, rejects writes with a mismatched origin, and refreshes the Supabase session before the route runs.
2. **Usage reservation:** AI routes call `reserveUsage` in `src/lib/usage-gate.ts`, which calls the Postgres `reserve_usage` function to check the plan limit and record the event in one transaction. Failed requests release the event through `release_usage`.
3. **Generation:** Routes read the active brand voice if needed, wrap untrusted page or transcript text with `wrapUntrustedContent`, and call `src/lib/ai-fallback.ts` to try eligible Groq models in order.
4. **Storage:** Results and history rows are written to user-scoped tables. RLS policies in `security.sql` limit reads and writes to the signed-in owner, while service role helpers handle usage reservations and webhook updates.
5. **Billing:** `POST /api/stripe/create-checkout` creates a subscription Checkout session with the user ID in metadata and client reference. `POST /api/stripe/webhook` verifies the signature, deduplicates the event in `processed_webhook_events`, and syncs `profiles.plan` and `subscriptions` through `src/lib/billing.ts`.
6. **Transcripts and downloads:** YouTube captions come from `src/lib/youtube-engine.ts`. Captionless videos and worker media become rows in `transcription_jobs` or `download_jobs`, which the Python worker claims with a row lock, processes, and streams through signed routes.

<a id="case-study"></a>

## <img src="https://api.iconify.design/lucide/book-open.svg?color=%23DB2777" width="22" height="22" alt=""> Case study

**Context:** Clario is a web workspace for creators who publish the same idea across several platforms.

**Problem:** each platform needs a different format, AI usage must be metered, and paid plans must be enforced on the server rather than in the browser.

**Constraints:** serverless routes cannot run Whisper or yt-dlp for long jobs, user data must stay isolated in Postgres, and Stripe payment events arrive asynchronously.

**Approach:** built a Next.js App Router app on Supabase with RLS, moved quota checks and profile guards into Postgres functions, added a separate Python worker for media work, and wired Stripe Checkout with signed idempotent webhooks.

| Decision | Chosen | Alternative | Reason | Cost of this choice |
|---|---|---|---|---|
| Usage limits | One `reserve_usage` RPC before each AI call, with `release_usage` on failure | App-side counter check and increment | Atomic under parallel requests | One extra RPC per AI request |
| Data isolation | Supabase RLS policies plus column grants | App-only ownership checks | Isolation enforced at the database | Policies and grants need to stay in sync with schema |
| SQL layout | Three ordered files: schema, routines, security | Numbered migration folder | One clear apply order | `schema.sql` drops existing tables on rerun |
| Long media jobs | Separate Python worker polling a Postgres job queue | Doing all work in serverless routes | Whisper and yt-dlp need time, disk, and FFmpeg | Requires a container host and shared secret |
| Billing state | Webhook driven profile and subscription sync with processed event IDs | Granting plan from the checkout redirect | Payment confirmation stays server side and retries are safe | Requires a Dashboard webhook endpoint and signing secret |

**Outcome:** verified on December 31, 2026: `pnpm lint` (0 errors), `pnpm typecheck`, `pnpm test` (20 of 20 Node tests), and `pnpm build` all pass. The CI workflow also applies the three SQL files to a disposable Postgres service. A live Stripe payment and a browser pass on signed-in pages were not part of that check.

<a id="deployment"></a>

## <img src="https://api.iconify.design/lucide/cloud-upload.svg?color=%230284C7" width="22" height="22" alt=""> Deployment

Deploy to Vercel with the variables from Setup, setting `NEXT_PUBLIC_APP_URL` to `https://clario-hub.vercel.app` and using the production webhook secret from your Stripe Dashboard endpoint, not the local Stripe CLI secret.

Stripe webhook endpoint: `https://clario-hub.vercel.app/api/stripe/webhook`

Subscribe to these 11 events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`.

Supabase Auth URL Configuration: set Site URL to `https://clario-hub.vercel.app` and add `https://clario-hub.vercel.app/auth/callback*` plus `http://localhost:3000/auth/callback*` for local work.

Then check:

1. [ ] `/api/health` reports configured services and `database: ok`
2. [ ] Sign up, sign in, and password reset return through `/auth/callback`
3. [ ] Upgrade with a Stripe test card moves `profiles.plan` to `pro` and creates a `subscriptions` row
4. [ ] Billing Portal opens and canceling returns the plan to `free`
5. [ ] Private routes stay out of search results and sitemap entries

<a id="limitations"></a>

## <img src="https://api.iconify.design/lucide/triangle-alert.svg?color=%23D97706" width="22" height="22" alt=""> Limitations

1. Authenticated screens need a real Supabase project and signed-in session for end to end browser checks. The recorded checks cover types, lint, unit tests, SQL apply, and production build.
2. Worker features need a separately deployed Python 3.12 host with FFmpeg and a matching `WORKER_SHARED_SECRET`. Without it, downloader media and captionless transcription fail with a clear error.
3. Live billing needs Stripe keys, two price IDs, a portal configuration, and a Dashboard webhook endpoint. Test mode credentials must not be reused in production.
4. AI Memory is stored in Supabase, but no AI route reads it yet.
5. There is no React component or Playwright end to end suite in the repository. Node unit tests cover pure billing, plan, URL, and transcript helpers, and pytest covers worker text and download helpers.

<a id="contributing"></a>

## <img src="https://api.iconify.design/lucide/git-pull-request.svg?color=%2316A34A" width="22" height="22" alt=""> Contributing

Make one focused change per pull request and run `pnpm lint`, `pnpm typecheck`, and `pnpm test` first. Report security issues privately to muhammadtanveerabbas.contact@gmail.com.

<a id="license"></a>

## <img src="https://api.iconify.design/lucide/scale.svg?color=%233B82F6" width="22" height="22" alt=""> License

Released under the MIT license. See [LICENSE](LICENSE).

<a id="community"></a>

## <img src="https://api.iconify.design/lucide/users.svg?color=%23DB2777" width="22" height="22" alt=""> Community

<p align="left">
  <a href="https://github.com/MuhammadTanveerAbbas/Clario-ai"><img src="https://api.iconify.design/lucide/star.svg?color=%23D97706" width="14" height="14" alt=""> Star the repo</a> ·
  <a href="https://github.com/MuhammadTanveerAbbas/Clario-ai/issues"><img src="https://api.iconify.design/lucide/message-circle.svg?color=%230284C7" width="14" height="14" alt=""> Feature requests</a> ·
  <a href="https://github.com/MuhammadTanveerAbbas/Clario-ai/releases"><img src="https://api.iconify.design/lucide/rocket.svg?color=%23EF4444" width="14" height="14" alt=""> Releases</a> ·
  <a href="https://muhammadtanveerabbas.vercel.app"><img src="https://api.iconify.design/lucide/globe.svg?color=%2316A34A" width="14" height="14" alt=""> Website</a> ·
  <a href="https://tanveer-resume.netlify.app"><img src="https://api.iconify.design/lucide/file-text.svg?color=%23EA580C" width="14" height="14" alt=""> Resume</a> ·
    <a href="https://linkedin.com/in/muhammadtanveerabbas"><img src="https://cdn.jsdelivr.net/npm/devicon@2.18.0/icons/linkedin/linkedin-original.svg" width="14" height="14" alt=""> LinkedIn</a> ·
  <a href="https://github.com/muhammadtanveerabbas"><picture><source media="(prefers-color-scheme: dark)" srcset="https://api.iconify.design/simple-icons/github.svg?color=%23FFFFFF"><img src="https://api.iconify.design/simple-icons/github.svg?color=%23181717" width="14" height="14" alt=""></picture> GitHub</a> ·
  <a href="https://x.com/m_tanveerabbas"><picture><source media="(prefers-color-scheme: dark)" srcset="https://api.iconify.design/simple-icons/x.svg?color=%23FFFFFF"><img src="https://api.iconify.design/simple-icons/x.svg?color=%23000000" width="14" height="14" alt=""></picture> X</a> ·
  <a href="https://github.com/MuhammadTanveerAbbas/Clario-ai/pulls"><img src="https://api.iconify.design/lucide/code.svg?color=%230891B2" width="14" height="14" alt=""> Contribute</a>
</p>
