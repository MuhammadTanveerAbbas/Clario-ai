import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { extractVideoId, fetchTranscript, fetchVideoMetadata } from '@/lib/youtube-engine';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    let body: { url?: string };
    try { body = await req.json(); } catch { return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }); }

    const { url } = body;
    if (!url?.trim()) return NextResponse.json({ error: 'YouTube URL is required' }, { status: 400 });

    const videoId = extractVideoId(url.trim());
    if (!videoId) return NextResponse.json({ error: 'Invalid YouTube URL.' }, { status: 400 });

    const [transcript, metadata] = await Promise.all([
      fetchTranscript(videoId),
      fetchVideoMetadata(videoId),
    ]);

    // Real captions only. Never return a fabricated transcript.
    if (!transcript.text) {
      return NextResponse.json(
        {
          error: 'No captions or transcript available for this video.',
          hint: 'The video may have captions disabled, be private, age-restricted, or have no captions in a supported language. Paste the transcript text instead.',
          videoId,
          videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
          title: metadata.title,
          author: metadata.author,
          thumbnail: metadata.thumbnail,
          method: transcript.method,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      transcript: transcript.text,
      videoId,
      videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
      title: metadata.title,
      author: metadata.author,
      thumbnail: metadata.thumbnail,
      method: transcript.method,
      language: transcript.language,
      charCount: transcript.text.length,
    });
  } catch (error: unknown) {
    console.error('[youtube] Unexpected error:', error);
    return NextResponse.json({ error: 'Failed to process video.' }, { status: 500 });
  }
}
