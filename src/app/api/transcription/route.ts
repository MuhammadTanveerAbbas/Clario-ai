import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { extractVideoId } from '@/lib/youtube-url'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const EnqueueSchema = z.object({
  url: z.string().min(5).max(2048),
  language: z.string().max(20).optional(),
})

/**
 * POST /api/transcription
 * Enqueues a durable Whisper job for a YouTube video, or returns a cached
 * transcript when one already exists. The Python worker (worker/) processes
 * the job. Nothing is fabricated: the response either has a transcript, a job
 * id, or an error.
 */
export async function POST(request: Request) {
  try {

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = await request.json().catch(() => null)
    const parsed = EnqueueSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid input' }, { status: 400 })
    }

    const videoId = extractVideoId(parsed.data.url)
    if (!videoId) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 })
    }

    // Transcript cache is service-role only.
    const admin = createAdminClient()
    const { data: cached } = await admin
      .from('transcripts')
      .select('text, language')
      .eq('video_id', videoId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (cached?.text) {
      return NextResponse.json({ status: 'completed', transcript: cached.text, language: cached.language })
    }

    const { data: existing } = await supabase
      .from('transcription_jobs')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('video_id', videoId)
      .in('status', ['queued', 'processing'])
      .maybeSingle()
    if (existing) {
      return NextResponse.json({ status: existing.status, jobId: existing.id }, { status: 202 })
    }

    const { data: job, error } = await supabase
      .from('transcription_jobs')
      .insert({
        user_id: user.id,
        video_id: videoId,
        video_url: `https://www.youtube.com/watch?v=${videoId}`,
        language: parsed.data.language ?? 'auto',
      })
      .select('id, status')
      .single()

    if (error) {
      console.error('[transcription] enqueue failed:', error.message)
      return NextResponse.json({ error: 'Could not queue transcription' }, { status: 500 })
    }

    return NextResponse.json({ status: job.status, jobId: job.id }, { status: 202 })
  } catch (error) {
    console.error('[transcription] unexpected error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

/**
 * GET /api/transcription?jobId=...
 * Returns the job status for its owner, and the transcript when completed.
 */
export async function GET(request: Request) {
  try {

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const jobId = new URL(request.url).searchParams.get('jobId')
    if (!jobId || !/^[0-9a-f-]{36}$/i.test(jobId)) {
      return NextResponse.json({ error: 'Invalid jobId' }, { status: 400 })
    }

    // RLS also scopes this to the signed-in user.
    const { data: job } = await supabase
      .from('transcription_jobs')
      .select('id, status, error, transcript_id')
      .eq('id', jobId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 })

    if (job.status === 'completed' && job.transcript_id) {
      const admin = createAdminClient()
      const { data: transcript } = await admin
        .from('transcripts')
        .select('text, language')
        .eq('id', job.transcript_id)
        .maybeSingle()
      return NextResponse.json({
        status: 'completed',
        transcript: transcript?.text ?? null,
        language: transcript?.language ?? null,
      })
    }

    return NextResponse.json({ status: job.status, error: job.error })
  } catch (error) {
    console.error('[transcription] unexpected error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
