import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminEmail } from "@/lib/usage-gate";

export const dynamic = "force-dynamic";

// Deterministic UTC day key, same idea as dashboard-analytics.
function dayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

const FEATURE_LABELS: Record<string, string> = {
  summary: "Summary",
  chat: "Chat",
  remix: "Remix",
  brand_voice: "Brand Voice",
  youtube_analyze: "YouTube Analysis",
  comment: "Comments",
  repurpose: "Repurpose",
  transcript: "Transcript",
  login: "Login",
  signup: "Signup",
};

/**
 * GET /api/admin/analytics
 * Cross-user product numbers for admins only. Uses the service role, so the
 * admin check runs first and nothing is returned to anyone else.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isAdminEmail(user.email)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const admin = createAdminClient();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);
    const since = thirtyDaysAgo.toISOString();

    const [
      usersTotal,
      usersPro,
      usersNew,
      usageRows,
      summaries,
      remixes,
      chats,
      comments,
      subscriptions,
    ] = await Promise.all([
      admin.from("profiles").select("*", { count: "exact", head: true }),
      admin.from("profiles").select("*", { count: "exact", head: true }).eq("plan", "pro"),
      admin.from("profiles").select("*", { count: "exact", head: true }).gte("created_at", since),
      admin.from("usage_tracking").select("type, created_at").gte("created_at", since),
      admin.from("summarizer_history").select("*", { count: "exact", head: true }),
      admin.from("remix_history").select("*", { count: "exact", head: true }),
      admin.from("chat_sessions").select("*", { count: "exact", head: true }),
      admin.from("comment_history").select("*", { count: "exact", head: true }),
      admin.from("subscriptions").select("status"),
    ]);

    const firstError = [usersTotal, usersPro, usersNew, usageRows, summaries, remixes, chats, comments, subscriptions]
      .map((result) => result.error)
      .find(Boolean);
    if (firstError) {
      console.error("[admin-analytics] query failed:", firstError.message);
      return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
    }

    const dailyUsage: Record<string, number> = {};
    const byType: Record<string, number> = {};
    for (const row of usageRows.data ?? []) {
      const key = dayKey(new Date(row.created_at));
      dailyUsage[key] = (dailyUsage[key] ?? 0) + 1;
      byType[row.type] = (byType[row.type] ?? 0) + 1;
    }

    const trendData: Array<{ date: string; usage: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() - i);
      const key = dayKey(date);
      trendData.push({ date: key, usage: dailyUsage[key] ?? 0 });
    }

    const statusCounts: Record<string, number> = {};
    for (const row of subscriptions.data ?? []) {
      const status = row.status ?? "unknown";
      statusCounts[status] = (statusCounts[status] ?? 0) + 1;
    }

    const total = usersTotal.count ?? 0;
    const pro = usersPro.count ?? 0;

    return NextResponse.json({
      users: { total, pro, free: Math.max(total - pro, 0), newLast30Days: usersNew.count ?? 0 },
      usage: {
        last30Days: usageRows.data?.length ?? 0,
        byType: Object.entries(byType)
          .map(([type, value]) => ({ name: FEATURE_LABELS[type] ?? type, value }))
          .sort((a, b) => b.value - a.value),
        trendData,
      },
      content: {
        summaries: summaries.count ?? 0,
        remixes: remixes.count ?? 0,
        chats: chats.count ?? 0,
        comments: comments.count ?? 0,
      },
      subscriptions: statusCounts,
    });
  } catch (error) {
    console.error("[admin-analytics] unexpected error:", error);
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
