# Development setup: MCP servers and open-source tools

This guide covers the agent tooling (MCP) and the open-source stack Clario is
built on. It is for developers. The product runtime does not depend on MCP.

## What MCP is

MCP (Model Context Protocol) is an open protocol that lets an AI coding agent
use external tools: documentation search, web search, a browser, a database,
and so on. Each "MCP server" exposes a few tools. The agent decides when to
call them.

MCP is a developer aid. Clario itself talks to Groq, Supabase and Stripe
directly, and does not run an MCP server.

## MCP servers used with this project

| Server | What it gives you | When to use it |
|--------|-------------------|----------------|
| `context7` | Current library and framework documentation | Before writing code against a library API |
| `exa` | Web search over current sources | Versions, releases, people, companies |
| `chrome-devtools` | Browser automation and debugging (console, network, Lighthouse) | UI bugs, performance, checking a page |
| `browse` | Fast page opening and reading | Reading docs or checking a real page |
| `producthunt` | Product and MCP discovery | Finding tools for a job |
| `deepwiki` | AI docs for public GitHub repos | Understanding a dependency's code |
| `memory` | Saved project knowledge | Remembering decisions across sessions |
| `sequential-thinking` | Structured multi-step reasoning | Hard planning problems |

## Adding an MCP server

MCP servers are configured in your agent, not in this repository. In OpenCode,
the `mcp` block of `opencode.json` holds them. The shape is:

```jsonc
{
  "mcp": {
    // Remote server: the provider gives you the URL (and often a key).
    "example-remote": {
      "type": "remote",
      "url": "<server URL from the provider>",
      "enabled": true
    },
    // Local server: your machine runs a command over stdio.
    "example-local": {
      "type": "local",
      "command": ["npx", "-y", "<package name>"],
      "enabled": true
    }
  }
}
```

Get the exact URL or package from each project's own documentation. Do not
paste API keys into shared files; use environment variables.

## Open-source stack

| Tool | Role | Where |
|------|------|-------|
| Next.js 16 | Web app and API routes | `src/` |
| Supabase (PostgreSQL) | Database, auth, row-level security | `supabase/*.sql` |
| yt-dlp | Media downloads for 1,600+ sites | `worker/` |
| FFmpeg | Audio/video conversion and muxing | worker Dockerfile |
| faster-whisper | Speech-to-text for uncaptioned videos | `worker/` |
| FastAPI | Worker HTTP API | `worker/app/api.py` |
| Groq open-weight models | Summaries, remix, chat, brand voice | `src/lib/ai-fallback.ts` |
| Upstash-compatible limiter | Rate limiting | `src/lib/upstash-rate-limit.ts` |

Optional image-gallery downloads: `gallery-dl` can be added to the worker if
you want multi-image posts in one job. It is not installed today.

## The Downloader design (read before changing it)

- Files are **never** stored in the database, storage or git. The direct route
  streams a file from a public URL to the user. The worker downloads media to a
  temp folder, streams it with a signed link, and deletes it after a TTL.
- Only metadata goes into `download_history`.
- Every outbound fetch goes through `src/lib/public-url.ts` (SSRF guard) and
  `src/lib/public-fetch.ts` (pinned DNS, validated redirects).
- Direct downloads use a short-lived signed link (`src/lib/download-token.ts`)
  so the browser can download natively without buffering the file in memory.
- Format ids are shared between `src/config/downloads.ts` and
  `worker/app/download.py`. Change both together.

## Checks

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
# CI database job applies schema.sql → routines.sql → security.sql
python3 -m py_compile worker/app/*.py
```

Worker tests need `pytest` (or a small runner if it is not installed).
