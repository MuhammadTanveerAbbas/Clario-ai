import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateCompletion } from "@/lib/ai-fallback";
import { isAdminEmail, releaseUsage, reserveUsage } from "@/lib/usage-gate";

const MAX_CONTENT = 20000;

export async function POST(request: Request) {
  try {

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const content = String(body?.content || "").trim();
    const platform = String(body?.platform || "general").slice(0, 100);
    const tone = String(body?.tone || "friendly").slice(0, 100);
    const count = Math.min(Math.max(Number(body?.count) || 3, 1), 10);

    if (!content) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 });
    }
    if (content.length > MAX_CONTENT) {
      return NextResponse.json({ error: `Content too long (max ${MAX_CONTENT} characters)` }, { status: 400 });
    }

    const gate = await reserveUsage(supabase, user.id, "comment", {
      bypassLimit: isAdminEmail(user.email),
      metadata: { platform, tone, count },
    });
    if (!gate.ok) {
      return NextResponse.json({ error: gate.error, message: gate.message }, { status: gate.status });
    }

    const prompt = `Generate ${count} short ${tone} comments for ${platform} based on:\n\n${content}\n\nReturn only a JSON array of strings.`;
    try {
      const raw = await generateCompletion(prompt, "You are a helpful social media assistant. Output valid JSON only.", { temperature: 0.7, maxTokens: 800 });
      let comments: string[] = [];
      try {
        const parsed = JSON.parse(raw);
        comments = Array.isArray(parsed) ? parsed.map(String).slice(0, count) : [];
      } catch {
        comments = raw.split("\n").filter(Boolean).slice(0, count);
      }
      if (!comments.length) throw new Error("The AI returned no usable comments. Please try again.");

      const { error: saveError } = await supabase.from("comment_history").insert({
        user_id: user.id,
        input_type: "text",
        input_content: content,
        platform,
        tone,
        length: "short",
        generated_comments: comments,
      });
      if (saveError) console.error("[comments/generate] save error:", saveError.message);

      return NextResponse.json({ comments });
    } catch (e) {
      await releaseUsage(gate.reservation.eventId);
      return NextResponse.json({ error: e instanceof Error ? e.message : "Generation failed" }, { status: 500 });
    }
  } catch (e) {
    console.error("[comments/generate]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
