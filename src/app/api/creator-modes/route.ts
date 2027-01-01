import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sanitizeAndValidate } from '@/lib/input-validation';
import { generateWithFallback } from '@/lib/ai-fallback';
import { isAdminEmail, releaseUsage, reserveUsage } from '@/lib/usage-gate';
import { z } from 'zod';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const CreatorModeSchema = z.object({
  text: z.string().min(1, 'Text is required').max(50000, 'Text too long'),
  mode: z.enum(['youtube-description', 'twitter-thread', 'linkedin-post']),
});

const CREATOR_MODES = {
  'youtube-description': {
    name: 'YouTube Description',
    prompt: `Create a YouTube video description:

# [Catchy Title]

[2-3 sentence hook]

## What You'll Learn:
• [Key point 1]
• [Key point 2]
• [Key point 3]

## Timestamps:
0:00 - Intro
[X:XX] - [Topic]

## Resources:
• [Resource]

#hashtag1 #hashtag2`,
  },
  'twitter-thread': {
    name: 'Twitter Thread',
    prompt: `Create a 10-tweet thread. Each tweet max 280 chars. Use emojis. Make each valuable alone.`,
  },
  'linkedin-post': {
    name: 'LinkedIn Post',
    prompt: `Create LinkedIn post with hook, insights, and CTA. 150-200 words. Professional but conversational.`,
  },
};

export async function POST(request: Request) {
  try {

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const parsed = CreatorModeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid input', details: parsed.error.issues }, { status: 400 });
    }

    const { text, mode } = parsed.data;

    const validation = sanitizeAndValidate(text, 50000);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const modeConfig = CREATOR_MODES[mode as keyof typeof CREATOR_MODES];
    if (!modeConfig) {
      return NextResponse.json({ error: 'Invalid mode' }, { status: 400 });
    }

    const gate = await reserveUsage(supabase, user.id, 'creator_mode', {
      bypassLimit: isAdminEmail(user.email),
      metadata: { mode },
    });
    if (!gate.ok) {
      return NextResponse.json({ error: gate.error, message: gate.message }, { status: gate.status });
    }

    try {
      const result = await generateWithFallback(
        `Content:\n${validation.sanitized}`,
        modeConfig.prompt,
        { maxTokens: 2048, temperature: 0.7 }
      );
      return NextResponse.json({ result, modeName: modeConfig.name });
    } catch (aiError) {
      await releaseUsage(gate.reservation.eventId);
      throw aiError;
    }

  } catch (error: any) {
    console.error('Creator mode error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed' },
      { status: 500 }
    );
  }
}
