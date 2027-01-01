import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail, releaseUsage, reserveUsage } from '@/lib/usage-gate'
import { parsePublicHttpUrl } from '@/lib/public-url'
import { DownloadTooLargeError, fetchPublicUrl } from '@/lib/public-fetch'
import { signDownloadToken, verifyDownloadToken } from '@/lib/download-token'
import {
  DOWNLOAD_LINK_TTL_SECONDS,
  MAX_DOWNLOAD_BYTES,
  isAllowedContentType,
  type DownloadKind,
} from '@/config/downloads'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const KINDS = ['image', 'pdf', 'file'] as const

const EnqueueSchema = z.object({
  url: z.string().min(5).max(2048),
  kind: z.enum(KINDS).default('file'),
})

function safeFilename(raw: string | null, fallbackExt: string): string {
  if (raw) {
    const star = raw.match(/filename\*=(?:UTF-8'')?([^;]+)/i)
    const plain = raw.match(/filename="?([^";]+)"?/i)
    const value = star?.[1] ?? plain?.[1]
    if (value) {
      try {
        const decoded = decodeURIComponent(value.trim())
        const cleaned = decoded.replace(/[^\w.\- ]+/g, '_').slice(0, 120)
        if (cleaned && cleaned !== '.' && cleaned !== '..') return cleaned
      } catch {
        // fall through to the fallback
      }
    }
  }
  return `download.${fallbackExt}`
}

function extensionFor(contentType: string): string {
  const type = contentType.split(';')[0].trim().toLowerCase()
  if (type === 'application/pdf') return 'pdf'
  if (type.startsWith('image/')) return type.slice('image/'.length).replace('jpeg', 'jpg') || 'img'
  if (type.startsWith('audio/')) return type.slice('audio/'.length) || 'audio'
  if (type.startsWith('video/')) return type.slice('video/'.length) || 'video'
  if (type.startsWith('text/')) return 'txt'
  return 'bin'
}

/**
 * POST /api/download/file
 * Reserves one request and returns a short-lived signed link. The browser then
 * downloads natively through GET, so large files are never buffered in memory.
 */
export async function POST(request: NextRequest) {
  let reservation: { eventId: string } | null = null
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    const parsed = EnqueueSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }

    const url = parsePublicHttpUrl(parsed.data.url)
    if (!url) {
      return NextResponse.json(
        { error: 'This URL is not public. Use a public HTTP or HTTPS link.' },
        { status: 422 }
      )
    }

    const gate = await reserveUsage(supabase, user.id, 'download', {
      bypassLimit: isAdminEmail(user.email),
      metadata: { kind: parsed.data.kind },
    })
    if (!gate.ok) {
      return NextResponse.json({ error: gate.error, message: gate.message }, { status: gate.status })
    }
    reservation = { eventId: gate.reservation.eventId }

    const expires = Math.floor(Date.now() / 1000) + DOWNLOAD_LINK_TTL_SECONDS
    const token = signDownloadToken(url.toString(), expires, user.id)
    if (!token) {
      await releaseUsage(reservation.eventId)
      return NextResponse.json(
        { error: 'Download links are not configured (DOWNLOAD_LINK_SECRET or WORKER_SHARED_SECRET).' },
        { status: 500 }
      )
    }

    const params = new URLSearchParams({
      url: url.toString(),
      expires: String(expires),
      token,
      kind: parsed.data.kind,
    })

    return NextResponse.json({
      downloadUrl: `/api/download/file?${params.toString()}`,
      expiresAt: new Date(expires * 1000).toISOString(),
      maxBytes: MAX_DOWNLOAD_BYTES,
    })
  } catch (error) {
    if (reservation) await releaseUsage(reservation.eventId)
    console.error('[download/file] POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * GET /api/download/file?url=&expires=&token=&kind=
 * Streams the file to the browser and records metadata history after it
 * finishes. Nothing is written to disk or storage.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const params = request.nextUrl.searchParams
  const rawUrl = params.get('url') ?? ''
  const expires = Number(params.get('expires'))
  const token = params.get('token') ?? ''
  const kindParam = params.get('kind') ?? 'file'
  const kind: DownloadKind = (KINDS as readonly string[]).includes(kindParam)
    ? (kindParam as DownloadKind)
    : 'file'

  if (!rawUrl || !token || !verifyDownloadToken(rawUrl, expires, token, user.id)) {
    return NextResponse.json(
      { error: 'This download link is invalid or expired. Create a new one.' },
      { status: 403 }
    )
  }

  const url = parsePublicHttpUrl(rawUrl)
  if (!url) {
    return NextResponse.json(
      { error: 'This URL is not public. Use a public HTTP or HTTPS link.' },
      { status: 422 }
    )
  }

  const controller = new AbortController()
  const headerTimeout = setTimeout(() => controller.abort(), 30_000)

  let opened: Awaited<ReturnType<typeof fetchPublicUrl>>
  try {
    opened = await fetchPublicUrl(url.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: '*/*',
      },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    return NextResponse.json(
      { error: message || 'Could not reach that URL.' },
      { status: 422 }
    )
  } finally {
    clearTimeout(headerTimeout)
  }

  const { response, finalUrl, close } = opened

  try {
    if (!response.ok || !response.body) {
      close()
      return NextResponse.json(
        { error: `The source returned HTTP ${response.status}.` },
        { status: 422 }
      )
    }

    const contentType = response.headers.get('content-type') ?? 'application/octet-stream'
    if (!isAllowedContentType(kind, contentType)) {
      close()
      return NextResponse.json(
        {
          error:
            kind === 'image'
              ? 'That link is not an image.'
              : kind === 'pdf'
                ? 'That link is not a PDF.'
                : 'That file type is not supported.',
        },
        { status: 422 }
      )
    }

    const declaredLength = Number(response.headers.get('content-length'))
    if (Number.isFinite(declaredLength) && declaredLength > MAX_DOWNLOAD_BYTES) {
      close()
      return NextResponse.json(
        { error: `File is larger than the ${Math.round(MAX_DOWNLOAD_BYTES / (1024 * 1024))} MB limit.` },
        { status: 413 }
      )
    }

    const filename = safeFilename(
      response.headers.get('content-disposition'),
      extensionFor(contentType)
    )

    let bytes = 0
    const source = response.body
    const stream = new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controllerOut) {
        bytes += chunk.byteLength
        if (bytes > MAX_DOWNLOAD_BYTES) {
          controllerOut.error(new DownloadTooLargeError(MAX_DOWNLOAD_BYTES))
          return
        }
        controllerOut.enqueue(chunk)
      },
      async flush() {
        close()
        const { error } = await supabase.from('download_history').insert({
          user_id: user.id,
          source_url: finalUrl.toString().slice(0, 2048),
          title: filename.slice(0, 300),
          kind,
          format: contentType.split(';')[0].slice(0, 50),
          size_bytes: bytes,
          status: 'completed',
        })
        if (error) console.error('[download/file] history insert failed:', error.message)
      },
    })

    const headers: Record<string, string> = {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    }
    if (Number.isFinite(declaredLength) && declaredLength > 0) {
      headers['Content-Length'] = String(declaredLength)
    }

    return new Response(source.pipeThrough(stream), { headers })
  } catch (error) {
    close()
    console.error('[download/file] GET error:', error)
    return NextResponse.json({ error: 'Download failed.' }, { status: 502 })
  }
}
