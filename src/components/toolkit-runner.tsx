"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, History, Loader2, Sparkles } from "lucide-react";
import { Page, PageHeader, EmptyState, SectionHeading } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { TOOLKIT_TASKS, type ToolkitTask } from "@/config/toolkit";

interface RecentResult {
  id: string;
  input: string;
  output: { result?: string } | null;
  created_at: string;
}

export function ToolkitRunner({
  task,
  title,
  description,
}: {
  task: ToolkitTask;
  title: string;
  description: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const { user } = useAuth();

  const [input, setInput] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recent, setRecent] = useState<RecentResult[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  const loadRecent = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("toolkit_results")
      .select("id, input, output, created_at")
      .eq("user_id", user.id)
      .eq("tool", TOOLKIT_TASKS[task])
      .order("created_at", { ascending: false })
      .limit(5);
    setRecent((data as RecentResult[]) ?? []);
  }, [supabase, user, task]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadRecent();
  }, [loadRecent]);

  async function run() {
    setLoading(true);
    setError("");
    setResult("");
    try {
      const response = await fetch("/api/ai/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task, input }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || data?.error || "Failed");
      setResult(data.result || "");
      loadRecent();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Failed");
    } finally {
      setLoading(false);
    }
  }

  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setError("Could not copy. Select the text manually.");
    }
  }

  return (
    <Page>
      <PageHeader title={title} description={description} />

      <section className="surface mb-8">
        <div className="space-y-4 px-5 py-5 sm:px-6">
          <div>
            <Label htmlFor={`toolkit-${task}`}>Input</Label>
            <Textarea
              id={`toolkit-${task}`}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              rows={5}
              placeholder="Paste your topic, draft, or source material..."
              className="mt-1.5"
            />
          </div>
          {error ? (
            <p className="text-[12.5px] font-medium text-[var(--error)]">
              {error}
            </p>
          ) : null}
          <Button
            type="button"
            onClick={run}
            disabled={loading || !input.trim()}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {loading ? "Working..." : "Generate"}
          </Button>
        </div>
      </section>

      {result ? (
        <section className="surface mb-8 p-5 sm:p-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[14px] font-semibold text-[var(--ink)]">
              Result
            </h2>
            <Button variant="secondary" size="sm" onClick={() => copy("latest", result)}>
              <Copy className="h-3.5 w-3.5" />
              {copied === "latest" ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="app-prose whitespace-pre-wrap">{result}</p>
        </section>
      ) : (
        <EmptyState
          icon={Sparkles}
          title="No result yet"
          description="Add your input above and run the tool to see the output."
        />
      )}

      {recent.length > 0 ? (
        <section className="mt-8">
          <SectionHeading
            title="Recent runs"
            description="Your last results for this tool. Each AI run counts as one request."
          />
          <ul className="surface divide-y divide-[var(--line)] overflow-hidden">
            {recent.map((row) => {
              const text = row.output?.result ?? "";
              return (
                <li key={row.id} className="flex gap-3 px-4 py-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-3)]">
                    <History className="h-4 w-4" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] text-[var(--ink-3)]">
                      {row.input}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-[var(--ink-2)]">
                      {text.slice(0, 220)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Copy this result"
                    onClick={() => copy(row.id, text)}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </Page>
  );
}
