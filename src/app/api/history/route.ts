import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type HistoryItemType =
  | "summary"
  | "remix"
  | "chat"
  | "comment"
  | "repurpose";

interface HistoryItem {
  id: string;
  type: HistoryItemType;
  title: string;
  preview: string;
  createdAt: string;
}

const LIMIT = 20;

function firstLine(text: string | null | undefined, max = 220): string {
  if (!text) return "";
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

/**
 * GET /api/history
 * One unified feed of everything the user generated: summaries, remixes,
 * chats, comments and repurposed content, newest first. The legacy
 * `comments` and `repurpose` keys are kept for the dashboard.
 */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [summaries, remixes, chats, comments, repurpose] = await Promise.all([
    supabase
      .from("summarizer_history")
      .select("id, source_title, source_type, summary_mode, output_text, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("remix_history")
      .select("id, input_text, outputs, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("chat_sessions")
      .select("id, title, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("comment_history")
      .select("id, platform, generated_comments, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
    supabase
      .from("repurpose_history")
      .select("id, source_text, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(LIMIT),
  ]);

  const items: HistoryItem[] = [
    ...(summaries.data ?? []).map((row) => ({
      id: `summary-${row.id}`,
      type: "summary" as const,
      title: row.source_title || `Summary · ${row.summary_mode}`,
      preview: firstLine(row.output_text),
      createdAt: row.created_at,
    })),
    ...(remixes.data ?? []).map((row) => {
      const formats = Object.keys((row.outputs as Record<string, string>) ?? {});
      return {
        id: `remix-${row.id}`,
        type: "remix" as const,
        title: `Remix · ${formats.length ? formats.join(", ") : "no formats"}`,
        preview: firstLine(row.input_text),
        createdAt: row.created_at,
      };
    }),
    ...(chats.data ?? []).map((row) => ({
      id: `chat-${row.id}`,
      type: "chat" as const,
      title: row.title || "Chat",
      preview: "Open the chat to continue the conversation.",
      createdAt: row.updated_at,
    })),
    ...(comments.data ?? []).map((row) => ({
      id: `comment-${row.id}`,
      type: "comment" as const,
      title: `Comments · ${row.platform}`,
      preview: firstLine(JSON.stringify(row.generated_comments)),
      createdAt: row.created_at,
    })),
    ...(repurpose.data ?? []).map((row) => ({
      id: `repurpose-${row.id}`,
      type: "repurpose" as const,
      title: "Repurposed content",
      preview: firstLine(row.source_text),
      createdAt: row.created_at,
    })),
  ].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return NextResponse.json({
    items,
    // Legacy shape for the dashboard counters.
    comments: comments.data ?? [],
    repurpose: repurpose.data ?? [],
  });
}
