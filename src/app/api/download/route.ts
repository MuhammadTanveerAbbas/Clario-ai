import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail, releaseUsage, reserveUsage } from '@/lib/usage-gate'
import { parsePublicHttpUrl } from '@/lib/public-url'
import { signWorkerToken } from '@/lib/download-token'
import { DEFAULT_MEDIA_FORMAT, isMediaFormat } from '@/config/downloads'

export const dynamic = 'force-dynamic'

const EnqueueSchema = z.object({
  url: z.string().min(5).max(2048),
  format: z.string().max(50).default(DEFAULT_MEDIA_FORMAT),
})

/**
 * POST /api/download
 * Queues a media download (yt-dlp + FFmpeg) for the Python worker.
 * The file is streamed to the user later and never stored.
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
    if (!isMediaFormat(parsed.data.format)) {
      return NextResponse.json({ error: 'Unknown format' }, { status: 400 })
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
      metadata: { kind: 'media', format: parsed.data.format },
    })
    if (!gate.ok) {
      return NextResponse.json({ error: gate.error, message: gate.message }, { status: gate.status })
    }
    reservation = { eventId: gate.reservation.eventId }

    const { data: history, error: historyError } = await supabase
      .from('download_history')
      .insert({
        user_id: user.id,
        source_url: url.toString(),
        kind: 'media',
        format: parsed.data.format,
        status: 'queued',
      })
      .select('id')
      .single()
    if (historyError || !history) {
      await releaseUsage(reservation.eventId)
      console.error('[download] history insert failed:', historyError?.message)
      return NextResponse.json({ error: 'Could not queue the download.' }, { status: 500 })
    }

    const { data: job, error: jobError } = await supabase
      .from('download_jobs')
      .insert({
        user_id: user.id,
        source_url: url.toString(),
        format: parsed.data.format,
        history_id: history.id,
      })
      .select('id')
      .single()

    if (jobError || !job) {
      await supabase.from('download_history').delete().eq('id', history.id)
      await releaseUsage(reservation.eventId)
      const duplicate = jobError?.code === '23505'
      return NextResponse.json(
        {
          error: duplicate
            ? 'You already have a download running. Wait for it to finish.'
            : 'Could not queue the download.',
        },
        { status: duplicate ? 409 : 500 }
      )
    }

    return NextResponse.json({ jobId: job.id, historyId: history.id }, { status: 202 })
  } catch (error) {
    if (reservation) await releaseUsage(reservation.eventId)
    console.error('[download] POST error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * GET /api/download?jobId=...
 * Job status for its owner. When done, returns a short-lived stream URL on
 * the worker. RLS scopes the job to the signed-in user.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const jobId = request.nextUrl.searchParams.get('jobId')
    if (!jobId || !/^[0-9a-f-]{36}$/i.test(jobId)) {
      return NextResponse.json({ error: 'Invalid jobId' }, { status: 400 })
    }

    const { data: job } = await supabase
      .from('download_jobs')
      .select('id, status, error, title, file_ext, mime_type, size_bytes')
      .eq('id', jobId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 })

    let streamUrl: string | null = null
    if (job.status === 'completed') {
      const base = process.env.WORKER_PUBLIC_URL?.replace(/\/$/, '')
      const expires = Math.floor(Date.now() / 1000) + 300
      const token = signWorkerToken(job.id, expires)
      if (base && token) {
        streamUrl = `${base}/download/${job.id}?expires=${expires}&token=${token}`
      }
    }

    return NextResponse.json({
      status: job.status,
      error: job.error,
      title: job.title,
      ext: job.file_ext,
      mime: job.mime_type,
      sizeBytes: job.size_bytes,
      streamUrl,
    })
  } catch (error) {
    console.error('[download] GET error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
