"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FileText,
  History,
  MessageSquare,
  MessageSquareText,
  Shuffle,
  Wand2,
} from "lucide-react";
import { Page, PageHeader, EmptyState } from "@/components/layout/page";

type HistoryItemType = "summary" | "remix" | "chat" | "comment" | "repurpose";

interface HistoryItem {
  id: string;
  type: HistoryItemType;
  title: string;
  preview: string;
  createdAt: string;
}

const TYPE_META: Record<
  HistoryItemType,
  { label: string; Icon: typeof History }
> = {
  summary: { label: "Summary", Icon: FileText },
  remix: { label: "Remix", Icon: Shuffle },
  chat: { label: "Chat", Icon: MessageSquare },
  comment: { label: "Comments", Icon: MessageSquareText },
  repurpose: { label: "Repurpose", Icon: Wand2 },
};

const FILTERS: Array<{ value: "all" | HistoryItemType; label: string }> = [
  { value: "all", label: "All" },
  { value: "summary", label: "Summaries" },
  { value: "remix", label: "Remixes" },
  { value: "chat", label: "Chats" },
  { value: "comment", label: "Comments" },
  { value: "repurpose", label: "Repurpose" },
];

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [filter, setFilter] = useState<"all" | HistoryItemType>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/history")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load history");
        return response.json();
      })
      .then((data) => setItems(data.items ?? []))
      .catch(() => {
        setItems([]);
        setError("Could not load history. Refresh to try again.");
      });
  }, []);

  const visible = useMemo(() => {
    const list = items ?? [];
    return filter === "all" ? list : list.filter((item) => item.type === filter);
  }, [items, filter]);

  return (
    <Page>
      <PageHeader
        title="History"
        description="Everything you have generated, in one place."
      />

      {error ? (
        <p className="mb-4 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-4 py-3 text-[12.5px] text-[var(--ink-2)]">
          {error}
        </p>
      ) : null}

      {items === null ? (
        <div className="space-y-3">
          <div className="h-4 w-28 animate-pulse rounded bg-[var(--surface-3)]" />
          <div className="surface h-40 animate-pulse" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No history yet"
          description="Summaries, remixes, chats and comments you generate will appear here."
        />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter history">
            {FILTERS.map((option) => {
              const active = filter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(option.value)}
                  className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors"
                  style={{
                    borderColor: active ? "var(--brand)" : "var(--line)",
                    background: active ? "var(--brand-soft)" : "var(--surface)",
                    color: active ? "var(--brand)" : "var(--ink-2)",
                  }}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {visible.length === 0 ? (
            <p className="surface-soft px-5 py-6 text-[13px] text-[var(--ink-3)]">
              Nothing of this type yet.
            </p>
          ) : (
            <ul className="surface divide-y divide-[var(--line)] overflow-hidden">
              {visible.map((item) => {
                const meta = TYPE_META[item.type];
                return (
                  <li key={item.id} className="flex gap-3 px-5 py-4">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-3)]">
                      <meta.Icon className="h-4 w-4" strokeWidth={1.7} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="min-w-0 truncate text-[13px] font-semibold text-[var(--ink)]">
                          {item.title}
                        </p>
                        <span className="text-[11.5px] text-[var(--ink-3)]">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 break-words text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                        {item.preview}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Page>
  );
}
