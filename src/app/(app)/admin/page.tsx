"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { Page, PageHeader, SectionHeading, EmptyState } from "@/components/layout/page";

interface AdminAnalytics {
  users: { total: number; pro: number; free: number; newLast30Days: number };
  usage: {
    last30Days: number;
    byType: Array<{ name: string; value: number }>;
    trendData: Array<{ date: string; usage: number }>;
  };
  content: { summaries: number; remixes: number; chats: number; comments: number };
  subscriptions: Record<string, number>;
}

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="surface p-5">
      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-3)]">
        {label}
      </p>
      <p className="mt-1.5 font-serif text-[28px] font-medium leading-none text-[var(--ink)]">
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
    </div>
  );
}

function BarList({ rows }: { rows: Array<{ name: string; value: number }> }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.name} className="flex items-center gap-3">
          <span className="w-32 shrink-0 truncate text-[12.5px] text-[var(--ink-2)]">
            {row.name}
          </span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]">
            <span
              className="block h-full rounded-full bg-[var(--brand)]"
              style={{ width: `${Math.max((row.value / max) * 100, 2)}%` }}
            />
          </span>
          <span className="w-10 shrink-0 text-right text-[12px] tabular-nums text-[var(--ink-3)]">
            {row.value}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "forbidden" | "error">("loading");

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then(async (response) => {
        if (response.status === 403 || response.status === 401) {
          setState("forbidden");
          return null;
        }
        if (!response.ok) throw new Error("Failed to load");
        return response.json();
      })
      .then((payload) => {
        if (payload) {
          setData(payload);
          setState("ready");
        }
      })
      .catch(() => setState("error"));
  }, []);

  const trendMax = Math.max(...(data?.usage.trendData.map((day) => day.usage) ?? [1]), 1);

  return (
    <Page>
      <PageHeader
        title="Admin analytics"
        description="Cross-user product numbers. Visible to the admin account only."
      />

      {state === "loading" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((key) => (
            <div key={key} className="surface h-24 animate-pulse" />
          ))}
        </div>
      ) : state === "forbidden" ? (
        <EmptyState
          icon={ShieldAlert}
          title="Admins only"
          description="This page is limited to the Clario admin account."
        />
      ) : state === "error" || !data ? (
        <p className="surface-soft px-5 py-6 text-[13px] text-[var(--ink-3)]">
          Could not load analytics. Refresh to try again.
        </p>
      ) : (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Users" value={data.users.total} />
            <StatCard label="Pro" value={data.users.pro} />
            <StatCard label="Free" value={data.users.free} />
            <StatCard label="New (30d)" value={data.users.newLast30Days} />
          </div>

          <section>
            <SectionHeading
              title="AI usage, last 30 days"
              description={`${data.usage.last30Days.toLocaleString()} events across all users.`}
            />
            <div
              className="surface flex h-28 items-end gap-[3px] p-4"
              role="img"
              aria-label="Daily usage for the last 30 days"
            >
              {data.usage.trendData.map((day) => (
                <span
                  key={day.date}
                  title={`${day.date}: ${day.usage}`}
                  className="flex-1 rounded-t-sm bg-[var(--brand)]"
                  style={{
                    height: `${Math.max((day.usage / trendMax) * 100, 2)}%`,
                    opacity: day.usage === 0 ? 0.15 : 0.75,
                  }}
                />
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section>
              <SectionHeading title="Usage by feature" />
              <div className="surface p-5">
                {data.usage.byType.length ? (
                  <BarList rows={data.usage.byType.slice(0, 10)} />
                ) : (
                  <p className="text-[13px] text-[var(--ink-3)]">No usage recorded yet.</p>
                )}
              </div>
            </section>

            <section>
              <SectionHeading title="Content created" />
              <div className="surface divide-y divide-[var(--line)]">
                {[
                  ["Summaries", data.content.summaries],
                  ["Remixes", data.content.remixes],
                  ["Chats", data.content.chats],
                  ["Comment sets", data.content.comments],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between px-5 py-3">
                    <span className="text-[13px] text-[var(--ink-2)]">{label}</span>
                    <span className="text-[13px] font-semibold tabular-nums text-[var(--ink)]">
                      {Number(value).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section>
            <SectionHeading title="Subscriptions" />
            <div className="surface p-5">
              {Object.keys(data.subscriptions).length ? (
                <BarList
                  rows={Object.entries(data.subscriptions)
                    .map(([name, value]) => ({ name, value }))
                    .sort((a, b) => b.value - a.value)}
                />
              ) : (
                <p className="text-[13px] text-[var(--ink-3)]">No subscriptions yet.</p>
              )}
            </div>
          </section>
        </div>
      )}
    </Page>
  );
}
