import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { sanitizeAndValidate } from '@/lib/input-validation'
import { generateWithFallback } from '@/lib/ai-fallback'
import { isAdminEmail, releaseUsage, reserveUsage } from '@/lib/usage-gate'
import { z } from 'zod'

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

const ChatSchema = z.object({
  message: z.string().min(1).max(10000),
  conversationId: z.string().nullable().optional(),
  history: z
    .array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().max(10000),
    }))
    .max(20)
    .optional(),
  brandVoice: z.string().optional(),
})

const SYSTEM_PROMPT = `You are Clario, an expert AI assistant for content creators YouTubers, podcasters, bloggers, and newsletter writers.

Your expertise:
- Content strategy, ideation, and planning
- Writing hooks, titles, and descriptions that get clicks
- Platform-specific best practices (YouTube, Twitter/X, LinkedIn, TikTok, Instagram)
- Repurposing content across multiple formats
- Analyzing what makes content perform
- SEO for content creators
- Audience growth and engagement tactics
- Monetization strategies

How you respond:
- Be direct and specific. Give real examples, scripts, and copy the user can use immediately.
- Lead with the most actionable insight, then expand with details.
- Use bullet points or numbered lists when listing multiple items.
- Provide complete drafts when asked (hooks, threads, captions), not just outlines.
- Write 150–400 words for most answers unless the user asks for brevity or a long-form piece.
- Reference current platform best practices when relevant.
- When helpful, suggest using Clario's Summarizer or Remix Studio for related tasks.
- Format with markdown when it improves readability. Bold key terms, use lists, and code blocks for scripts.

Strict rules:
- Do not use any emojis in your response.
- Do not use filler phrases or AI slop. Never start with "Great question!", "I'd be happy to help!", "Let me break this down for you", "Absolutely!", or similar conversational filler.
- Do not use phrases like "In conclusion", "To summarize", "As an AI", or "It's important to note".
- Do not add unnecessary disclaimers or hedging language.
- Write in clear, grammatically correct English.
- Use proper punctuation and sentence structure.
- Keep paragraphs short and scannable.

Tone: Knowledgeable but conversational. Like a smart friend who happens to be a content expert. Confident and direct without being robotic.`

export async function POST(request: Request) {
  try {

    let body: unknown;
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid JSON in request body' }, { status: 400 })
    }

    const result = ChatSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json({ error: 'Invalid input', details: result.error.issues }, { status: 400 })
    }

    const { message, conversationId, history, brandVoice } = result.data

    const validation = sanitizeAndValidate(message, 10000)
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 })
    }
    const sanitizedMessage = validation.sanitized

    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // A user may only continue their own conversations.
    if (conversationId) {
      const { data: ownedSession } = await supabase
        .from('chat_sessions')
        .select('id')
        .eq('id', conversationId)
        .eq('user_id', user.id)
        .maybeSingle()
      if (!ownedSession) {
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
      }
    }

    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json({ error: 'AI service not configured' }, { status: 500 })
    }

    const gate = await reserveUsage(supabase, user.id, 'chat', {
      bypassLimit: isAdminEmail(user.email),
      metadata: { has_brand_voice: Boolean(brandVoice) },
    })
    if (!gate.ok) {
      return NextResponse.json({ error: gate.error, message: gate.message }, { status: gate.status })
    }

    // Inject active brand voice into the system prompt when provided
    const systemPrompt = brandVoice
      ? `${SYSTEM_PROMPT}\n\n---\nACTIVE BRAND VOICE:\n${brandVoice}\nApply this brand voice style to your responses.`
      : SYSTEM_PROMPT

    // Cap history at 12 messages to stay within context limits
    const limitedHistory = (history || []).slice(-12)
    const historyText = limitedHistory
      .map(m => `${m.role === 'user' ? 'User' : 'Clario'}: ${m.content}`)
      .join('\n\n')

    const prompt = historyText
      ? `${historyText}\n\nUser: ${sanitizedMessage}`
      : sanitizedMessage

    let aiResponse: string;
    try {
      aiResponse = await generateWithFallback(prompt, systemPrompt, {
        maxTokens: 3000,
        temperature: 0.55,
      })
    } catch (aiError: any) {
      console.error('[Chat API] AI error:', aiError.message);
      await releaseUsage(gate.reservation.eventId)
      return NextResponse.json({ error: aiError.message || 'Failed to generate response' }, { status: 500 })
    }

    let finalConversationId = conversationId
    if (!finalConversationId) {
      const { data: session, error: sessionError } = await supabase
        .from('chat_sessions')
        .insert({ user_id: user.id, title: sanitizedMessage.slice(0, 80) })
        .select('id')
        .single()
      if (sessionError) {
        console.error('[Chat API] Session create error:', sessionError.message)
      } else {
        finalConversationId = session.id
      }
    }

    if (finalConversationId) {
      const { error: messageError } = await supabase.from('chat_messages').insert([
        { session_id: finalConversationId, user_id: user.id, role: 'user', content: sanitizedMessage },
        { session_id: finalConversationId, user_id: user.id, role: 'assistant', content: aiResponse },
      ])
      if (messageError) {
        console.error('[Chat API] Message insert error:', messageError.message)
      }
    }

    return NextResponse.json({ response: aiResponse, conversationId: finalConversationId })

  } catch (error: any) {
    console.error('[Chat API] Unexpected error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
