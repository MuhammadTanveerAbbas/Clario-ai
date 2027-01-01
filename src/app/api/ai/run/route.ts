import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateCompletion } from "@/lib/ai-fallback";
import { isAdminEmail, releaseUsage, reserveUsage } from "@/lib/usage-gate";
import { TOOLKIT_TASKS, isToolkitTask } from "@/config/toolkit";

const PROMPTS: Record<string, (input: string) => { prompt: string; system: string }> = {
  "angle-finder": (input) => ({ prompt: `Find 5 unique angles for: ${input}`, system: "You are a content strategist. Return a numbered list." }),
  "bio-builder": (input) => ({ prompt: `Write a compelling profile bio based on: ${input}`, system: "You write concise bios." }),
  "hook-generator": (input) => ({ prompt: `Generate 8 scroll-stopping hooks for: ${input}`, system: "You write hooks. Return a numbered list." }),
  "repurposer": (input) => ({ prompt: `Repurpose into 5 formats (tweet, linkedin, instagram, email, blog): ${input}`, system: "Return labeled sections." }),
  "image-prompt": (input) => ({
    prompt: `Turn this idea into one polished image-generation prompt: ${input}`,
    system:
      "You write prompts for text-to-image models (Midjourney, Flux, DALL-E, Stable Diffusion). " +
      "Return: 1) the main prompt with subject, style, lighting, composition and camera details; " +
      "2) a short '--ar' style suffix line; 3) a negative prompt line. Keep it under 180 words, no explanation.",
  }),
};

const MAX_INPUT = 20000;

export async function POST(request: Request) {
  try {

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const task = String(body?.task || "");
    const input = String(body?.input || "").trim();
    if (!isToolkitTask(task) || !PROMPTS[task]) {
      return NextResponse.json({ error: "Unknown task" }, { status: 400 });
    }
    if (!input) return NextResponse.json({ error: "Input required" }, { status: 400 });
    if (input.length > MAX_INPUT) {
      return NextResponse.json({ error: `Input too long (max ${MAX_INPUT} characters)` }, { status: 400 });
    }

    const gate = await reserveUsage(supabase, user.id, "toolkit", {
      bypassLimit: isAdminEmail(user.email),
      metadata: { tool: task },
    });
    if (!gate.ok) {
      return NextResponse.json({ error: gate.error, message: gate.message }, { status: gate.status });
    }

    const { prompt, system } = PROMPTS[task](input);
    try {
      const result = await generateCompletion(prompt, system, { temperature: 0.7, maxTokens: 1200 });
      const { error: saveError } = await supabase.from("toolkit_results").insert({
        user_id: user.id,
        tool: TOOLKIT_TASKS[task],
        input,
        output: { result },
      });
      if (saveError) console.error("[ai/run] save error:", saveError.message);
      return NextResponse.json({ result });
    } catch (e) {
      await releaseUsage(gate.reservation.eventId);
      return NextResponse.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 500 });
    }
  } catch (e) {
    console.error("[ai/run]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
