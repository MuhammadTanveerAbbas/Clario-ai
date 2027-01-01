import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Deterministic label for a day. Fixed locale and UTC so the bucket key used
// for aggregation is the same key used for the 30 day series.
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
  creator_mode: "Creator Mode",
  comment: "Comments",
  repurpose: "Repurpose",
  toolkit: "Toolkit",
  youtube_analyze: "YouTube Analysis",
  transcript: "Transcript",
  calendar_event: "Calendar",
  export_markdown: "Export (MD)",
  export_text: "Export (TXT)",
  export_pdf: "Export (PDF)",
  export_notion: "Export (Notion)",
  export_gdocs: "Export (Docs)",
  image_prompt: "Image Prompt",
  schedule: "Schedule",
  ai_run: "AI Run",
  subscription: "Subscription",
  login: "Login",
  signup: "Signup",
  onboarding: "Onboarding",
  limit_reached: "Limit Reached",
};

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);
    thirtyDaysAgo.setUTCHours(0, 0, 0, 0);

    const { data: usageData, error: usageError } = await supabase
      .from("usage_tracking")
      .select("type, created_at")
      .eq("user_id", user.id)
      .gte("created_at", thirtyDaysAgo.toISOString())
      .order("created_at", { ascending: true });

    if (usageError) {
      console.error("[dashboard-analytics] usage query failed:", usageError.message);
      return NextResponse.json(
        { error: "Failed to fetch usage data" },
        { status: 500 },
      );
    }

    const dailyUsage: Record<string, number> = {};
    const featureUsage: Record<string, number> = {};

    usageData?.forEach((record) => {
      const date = new Date(record.created_at);
      const key = dayKey(date);
      dailyUsage[key] = (dailyUsage[key] || 0) + 1;
      featureUsage[record.type] = (featureUsage[record.type] || 0) + 1;
    });

    const trendData: Array<{ date: string; usage: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() - i);
      const key = dayKey(date);
      trendData.push({ date: key, usage: dailyUsage[key] || 0 });
    }

    const featureData = Object.entries(featureUsage)
      .map(([type, value]) => ({
        name: FEATURE_LABELS[type] ?? type,
        value,
      }))
      .sort((a, b) => b.value - a.value);

    return NextResponse.json({
      trendData,
      featureData,
      totalUsage: usageData?.length || 0,
    });
  } catch (error) {
    console.error("[dashboard-analytics] unexpected error:", error);
    return NextResponse.json(
      { error: "Failed to fetch analytics" },
      { status: 500 },
    );
  }
}
