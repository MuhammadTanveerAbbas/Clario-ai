import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { generateWithFallback } from '@/lib/ai-fallback';
import { isAdminEmail, releaseUsage, reserveUsage } from '@/lib/usage-gate';
import { UNTRUSTED_CONTENT_RULE, wrapUntrustedContent } from '@/lib/prompt-guard';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const AnalyzeSchema = z.object({
  examples: z.string().min(50, 'Paste at least 50 characters of your writing').max(5000),
});

const LIMITS = { tone: 300, vocabulary: 300, personality: 300, description: 500 } as const;

interface Analysis {
  tone: string;
  vocabulary: string;
  personality: string;
  description: string;
}

function clamp(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function parseAnalysis(raw: string): Analysis | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
    const analysis: Analysis = {
      tone: clamp(parsed.tone, LIMITS.tone),
      vocabulary: clamp(parsed.vocabulary, LIMITS.vocabulary),
      personality: clamp(parsed.personality, LIMITS.personality),
      description: clamp(parsed.description, LIMITS.description),
    };
    return analysis.tone || analysis.vocabulary || analysis.personality ? analysis : null;
  } catch {
    return null;
  }
}

/**
 * POST /api/brand-voice/analyze
 * Reads a writing sample and returns structured voice attributes. It never
 * invents samples: the user's text is the only source.
 */
export async function POST(request: NextRequest) {
  try {

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const parsed = AnalyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid input', details: parsed.error.issues }, { status: 400 });
    }

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 500 });
    }

    const gate = await reserveUsage(supabase, user.id, 'brand_voice', {
      bypassLimit: isAdminEmail(user.email),
      metadata: { action: 'analyze', sample_chars: parsed.data.examples.length },
    });
    if (!gate.ok) {
      return NextResponse.json({ error: gate.error, message: gate.message }, { status: gate.status });
    }

    const systemPrompt = `You analyze a writer's voice from a writing sample.
Return ONLY a JSON object with exactly these string keys:
{"tone": "...", "vocabulary": "...", "personality": "...", "description": "..."}

Rules:
- tone: the emotional register and formality, e.g. "Conversational, direct, lightly humorous". Max 300 characters.
- vocabulary: word choice and sentence style, e.g. "Short sentences, plain words, occasional technical terms". Max 300 characters.
- personality: how the writer comes across, e.g. "Confident and helpful, never boastful". Max 300 characters.
- description: 1-2 sentences on how to imitate this voice. Max 500 characters.
- Describe only what the sample actually shows. Do not invent facts about the writer.
- No markdown, no code fences, JSON only.`;

    let raw: string;
    try {
      raw = await generateWithFallback(
        `${UNTRUSTED_CONTENT_RULE}\n\nAnalyze the voice in this writing sample and return the JSON object.\n\n${wrapUntrustedContent('writing_sample', parsed.data.examples)}`,
        systemPrompt,
        { maxTokens: 700, temperature: 0.2 }
      );
    } catch (error) {
      await releaseUsage(gate.reservation.eventId);
      console.error('[Brand Voice Analyze] AI error:', error instanceof Error ? error.message : error);
      return NextResponse.json({ error: 'AI generation failed. Please try again.' }, { status: 502 });
    }

    const analysis = parseAnalysis(raw);
    if (!analysis) {
      await releaseUsage(gate.reservation.eventId);
      return NextResponse.json({ error: 'Could not read the analysis. Please try again.' }, { status: 502 });
    }

    return NextResponse.json({ analysis });
  } catch (error) {
    console.error('[Brand Voice Analyze] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
