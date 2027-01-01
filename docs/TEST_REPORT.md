# Clario Test Report

Run on 2026-12-19 on the project machine (Linux, Node 26.14.0, pnpm 12.18.0,
PostgreSQL 16 in Docker). Only checks that were actually executed are listed as
results. Everything else is under "Not run".

## Production checks

| Check | Command | Result |
|-------|---------|--------|
| Type check, baseline | `pnpm typecheck` | PASS (exit 0) |
| Production build, baseline | `pnpm build` | PASS (exit 0) |
| Lint, baseline | `pnpm exec eslint .` | FAIL: 7 errors, 7 warnings |
| Type check, after changes | `pnpm typecheck` | PASS (exit 0) |
| Lint, after changes | `pnpm exec eslint . --quiet` | PASS (exit 0, 0 errors) |
| Production build, after changes | `pnpm build` | PASS (exit 0) |

The 7 lint errors were React hook rule violations (setState inside effects and
a ref written during render). They were fixed or narrowly disabled with a
reason. ESLint warnings (mostly `next/image` suggestions) still exist and were
not re-counted after the fixes.

Final rounds, after the analytics, prompt-guard, remix-history, transcription
route and worker changes: `pnpm typecheck` exit 0, `pnpm test` 11 of 11 pass,
`pnpm build` exit 0.

Latest round, after remix format gating, brand voice analysis, admin
analytics, unified history, the rate limiter consolidation and the SEO changes:
`pnpm typecheck` exit 0, `pnpm lint` exit 0 (0 errors, 6 `next/image`
warnings), `pnpm test` 14 of 14 pass.

## Python worker

- `python3 -m py_compile worker/app/*.py`: PASS.
- `worker/tests/test_text.py`: 4 of 4 pass. pytest is not installed on this
  machine, so the test functions were executed with a small runner. CI installs
  pytest and runs them normally.
- Not run: transcription with a real Whisper model, a yt-dlp download, or the
  Docker image build. These need a host with the model weights and network
  budget.

## Unit tests

Command: `pnpm test` (Node's built-in test runner on `tests/**/*.test.mjs`).

Result: **20 tests, 20 passed, 0 failed.**

| File | What it covers |
|------|----------------|
| `tests/public-url.test.mjs` | SSRF guard: private, link-local, CGNAT, metadata, reserved IPv4, private and embedding IPv6, scheme and localhost rejection, https defaulting |
| `tests/transcript.test.mjs` | Transcript cleanup, entity decoding, paragraph grouping, YouTube id extraction for every supported URL shape, invalid URL rejection |
| `tests/plans.test.mjs` | Tier normalization (unknown falls back to free), free and pro request, remix format and brand voice limits |
| `tests/billing.test.mjs` | Stripe id unwrapping, origin resolution, subscription status mapping, billing period, invoice subscription id, price and cycle |

Note: Node prints a `MODULE_TYPELESS_PACKAGE_JSON` warning because it imports
`.ts` files from an `.mjs` test. The tests pass. Adding `"type": "module"` to
package.json would silence it but could affect other tooling, so it was left
alone.

## Database tests

Historical: migrations 0001-0004 plus security assertions passed on PostgreSQL 16.
Current layout consolidates that into `schema.sql`, `routines.sql`, `security.sql`.
CI applies those three files to a disposable Postgres with an auth shim.

## Browser check (marketing pages)

Ran the production server on port 3100 and opened `/pricing` with agent-browser.
Checked the rendered page at 1440, 768 and 360 px widths by screenshot: the
plan cards, updated feature lists and the pricing table render with no
horizontal overflow and readable text. The per-page title
(`Pricing - Free and Pro plans | Clario`) and canonical metadata are served.
Signed-in pages were not checked in a browser (no test account).

## Downloader round

After download support landed, the download routes, the worker download queue and the
Image Prompt tool:

| Check | Command | Result |
|-------|---------|--------|
| Type check | `pnpm typecheck` | PASS (exit 0) |
| Lint | `pnpm lint` | PASS (exit 0, 0 errors, 6 `next/image` warnings) |
| Unit tests | `pnpm test` | PASS: 14 of 14 |
| Production build | `pnpm build` | PASS (exit 0) |
| Database | CI applies `schema.sql` → `routines.sql` → `security.sql` | Smoke apply on disposable Postgres |
| Worker | `worker/tests` | PASS: 11 of 11 (4 text + 7 download helpers). pytest is not installed here, so a small runner executed them |
| Browser | agent-browser against `PORT=3200 pnpm start` | Landing page checked at 1440, 768 and 360 px: renders, no horizontal overflow. `/` `pricing` `sign-in` return 200. No signed-in session, so app pages were not visually checked |

Note: port 3100 was occupied by another project (Readlyn) during this run, so
Clario used 3200. Screenshots from the occupied port were discarded.

Not run for the Downloader: a real media download end to end (the worker has no
host), and the signed-in UI (needs a test Supabase project). The SQL and unit
tests cover the pure parts: tokens, format mapping, filenames, path safety and
RLS.

## Final SHIP round (2026-12-31)

| Check | Command | Result |
|-------|---------|--------|
| Type check | `pnpm typecheck` | PASS (exit 0) |
| Lint | `pnpm lint` | PASS (0 errors, 0 warnings) |
| Unit tests | `pnpm test` | PASS: 20 of 20 |
| Production build | `pnpm build` | PASS (exit 0) |
| Worker helper tests | small Python runner over `worker/tests` (pytest not installed) | PASS: 11 of 11 |
| Social card | Built `/opengraph-image`, copied to `docs/images/og.png` | 1200 x 630 PNG, visually checked, matches served bytes |
| Route statuses | `PORT=3100 pnpm start` plus curl | Public pages and metadata files 200, unknown path 404, `/dashboard` `/settings` `/admin` 307 to `/sign-in` |
| Head and metadata | curl on `/`, `/about`, `/pricing`, `/privacy`, `/terms`, `/refund` | Unique title, description, one `h1`, canonical, full Open Graph and X tags with 1200 x 630 image and alt |
| JSON-LD | Parsed from `/` | Valid JSON, escaped `<`, graph of Organization, WebSite, SoftwareApplication with Offers $19 and $180 |
| `robots.txt`, `sitemap.xml`, `llms.txt` | curl | 200, `/about` and `/llms.txt` allowed for AI crawlers, sitemap lists six public pages |
| Auth and private pages | curl | `/sign-in` has `noindex, nofollow`; app layout sets `noindex`; unauthenticated app paths redirect to sign-in |

Open items from the audit are listed in the final chat report: dark theme not
present in the project, rate limit IP source, CSP `unsafe-inline`/`unsafe-eval`,
health endpoint config disclosure, and origin checks that allow missing
headers. No live Stripe payment, live Postgres apply, or signed-in browser pass
was run in this round.

## Not run, and why

| Check | Reason |
|-------|--------|
| End to end browser tests | Needs a test Supabase project, Stripe test keys and running servers |
| Tests against the live app or live database | No live credentials in this session |
| Worker transcription with a real model | Needs a host with Whisper weights and network budget (the text tests did run, see above) |
| Browser checks of signed-in pages | Need a test Supabase project and a signed-in session |
| Responsive check of the marketing pages | Requires a running dev server and browser session, not done in this round |
| Load and performance tests | No deployed environment to measure |
| Dependency advisory scan | Offline package audit not configured |
| Git history secret scan | Git actions need the owner's approval |

No feature is marked PASS on the strength of a compile alone. See
`FEATURE_STATUS.md` for each feature's status.
