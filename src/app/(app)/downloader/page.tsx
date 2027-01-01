"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Music,
  Trash2,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingPage } from "@/components/ui/loading-page";
import { Page, PageHeader, SectionHeading, EmptyState } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_MEDIA_FORMAT,
  MAX_DOWNLOAD_BYTES,
  MEDIA_FORMATS,
} from "@/config/downloads";

type Tab = "media" | "image" | "pdf" | "file";

interface HistoryRow {
  id: string;
  source_url: string;
  title: string | null;
  kind: "media" | "image" | "pdf" | "file";
  format: string | null;
  size_bytes: number | null;
  status: "queued" | "processing" | "completed" | "failed";
  error: string | null;
  created_at: string;
}

interface JobState {
  jobId: string;
  status: string;
  title?: string | null;
  streamUrl?: string | null;
  error?: string | null;
}

const TABS: Array<{ id: Tab; label: string; hint: string }> = [
  { id: "media", label: "Media", hint: "YouTube, TikTok, X, SoundCloud and 1,600+ sites via yt-dlp" },
  { id: "image", label: "Image", hint: "A direct image link (jpg, png, webp, gif)" },
  { id: "pdf", label: "PDF", hint: "A direct PDF link" },
  { id: "file", label: "Any file", hint: "Any public file link the server can fetch" },
];

const KIND_ICON: Record<HistoryRow["kind"], typeof Download> = {
  media: Music,
  image: ImageIcon,
  pdf: FileText,
  file: Download,
};

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function statusBadge(status: HistoryRow["status"]) {
  if (status === "completed") return <Badge variant="accent">Done</Badge>;
  if (status === "failed") return <Badge variant="outline">Failed</Badge>;
  if (status === "processing") return <Badge variant="outline">Processing</Badge>;
  return <Badge variant="outline">Queued</Badge>;
}

export default function DownloaderPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, loading: authLoading } = useAuth();

  const [tab, setTab] = useState<Tab>("media");
  const [url, setUrl] = useState("");
  const [format, setFormat] = useState(DEFAULT_MEDIA_FORMAT);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [job, setJob] = useState<JobState | null>(null);
  const [history, setHistory] = useState<HistoryRow[]>([]);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("download_history")
      .select("id, source_url, title, kind, format, size_bytes, status, error, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(25);
    setHistory((data as HistoryRow[]) ?? []);
  }, [supabase, user]);

  useEffect(() => {
    if (authLoading || !user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadHistory();
  }, [authLoading, user, loadHistory]);

  // Refresh the history when the user returns to this tab (a native download
  // finishes outside React, so the server writes the row without us knowing).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") loadHistory();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [loadHistory]);

  const pollJob = useCallback(
    async (jobId: string) => {
      const deadline = Date.now() + 10 * 60 * 1000;
      while (Date.now() < deadline) {
        await sleep(3000);
        const res = await fetch(`/api/download?jobId=${jobId}`);
        const data = await res.json();
        if (!res.ok) {
          setJob({ jobId, status: "failed", error: data.error ?? "Status check failed" });
          return;
        }
        setJob({
          jobId,
          status: data.status,
          title: data.title,
          streamUrl: data.streamUrl,
          error: data.error,
        });
        if (data.status === "completed" || data.status === "failed") {
          loadHistory();
          return;
        }
      }
      setJob((prev) => (prev ? { ...prev, status: "timeout" } : prev));
    },
    [loadHistory]
  );

  const handleDownload = async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      setMessage({ type: "err", text: "Paste a link first." });
      return;
    }
    setBusy(true);
    setMessage(null);
    setJob(null);
    try {
      if (tab === "media") {
        const res = await fetch("/api/download", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: trimmed, format }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || data.error || "Could not queue the download");
        setJob({ jobId: data.jobId, status: "queued" });
        loadHistory();
        setBusy(false);
        await pollJob(data.jobId);
        return;
      }

      const res = await fetch("/api/download/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed, kind: tab }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Could not start the download");
      // Native browser download: no blob in memory, works for large files.
      window.location.assign(data.downloadUrl);
      setMessage({ type: "ok", text: "Download started. It will appear in history when it finishes." });
      setTimeout(loadHistory, 4000);
    } catch (error) {
      setMessage({
        type: "err",
        text: error instanceof Error ? error.message : "Something went wrong",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("download_history").delete().eq("id", id);
    if (error) {
      setMessage({ type: "err", text: "Could not delete the entry." });
      return;
    }
    setHistory((prev) => prev.filter((row) => row.id !== id));
  };

  const handleClear = async () => {
    if (!user || history.length === 0) return;
    const { error } = await supabase.from("download_history").delete().eq("user_id", user.id);
    if (error) {
      setMessage({ type: "err", text: "Could not clear history." });
      return;
    }
    setHistory([]);
  };

  if (authLoading || !user) return <LoadingPage />;

  const activeTab = TABS.find((item) => item.id === tab);
  const mediaFormats = MEDIA_FORMATS.filter((item) => item.group === "audio");
  const videoFormats = MEDIA_FORMATS.filter((item) => item.group === "video");

  return (
    <Page>
      <PageHeader
        title="Downloader"
        description="Paste a link and get the file. Files are streamed to you and never stored on Clario."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="surface p-5">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Download type">
            {TABS.map((item) => {
              const active = item.id === tab;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setTab(item.id);
                    setJob(null);
                    setMessage(null);
                  }}
                  className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors"
                  style={{
                    borderColor: active ? "var(--brand)" : "var(--line)",
                    background: active ? "var(--brand-soft)" : "var(--surface)",
                    color: active ? "var(--brand)" : "var(--ink-2)",
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-[12.5px] text-[var(--ink-3)]">{activeTab?.hint}</p>

          <div className="mt-4 space-y-4">
            <div>
              <Label htmlFor="download-url">Link</Label>
              <Input
                id="download-url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://..."
                inputMode="url"
                autoComplete="off"
                className="mt-1.5"
              />
            </div>

            {tab === "media" ? (
              <div>
                <Label htmlFor="download-format">Format</Label>
                <select
                  id="download-format"
                  value={format}
                  onChange={(event) => setFormat(event.target.value)}
                  className="mt-1.5 h-10 w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-[13.5px] text-[var(--ink)]"
                >
                  <optgroup label="Audio">
                    {mediaFormats.map((item) => (
                      <option key={item.id} value={item.id}>{item.label}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Video">
                    {videoFormats.map((item) => (
                      <option key={item.id} value={item.id}>{item.label}</option>
                    ))}
                  </optgroup>
                </select>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-3">
              <p className="text-[11.5px] text-[var(--ink-3)]">
                Max {Math.round(MAX_DOWNLOAD_BYTES / (1024 * 1024))} MB · 1 request per download
              </p>
              <Button onClick={handleDownload} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {busy ? "Working..." : tab === "media" ? "Prepare download" : "Download"}
              </Button>
            </div>

            {message ? (
              <p
                role="status"
                className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-[12.5px]"
                style={{ color: message.type === "err" ? "#b91c1c" : "var(--ink-2)" }}
              >
                {message.text}
              </p>
            ) : null}

            {job ? (
              <div className="rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-3 text-[12.5px]">
                <div className="flex items-center gap-2 text-[var(--ink-2)]">
                  {job.status === "completed" ? (
                    <CheckCircle2 className="h-4 w-4" style={{ color: "#0f766e" }} />
                  ) : job.status === "failed" || job.status === "timeout" ? (
                    <XCircle className="h-4 w-4" style={{ color: "#b91c1c" }} />
                  ) : (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span className="font-medium capitalize">{job.status}</span>
                  {job.title ? <span className="truncate text-[var(--ink-3)]">· {job.title}</span> : null}
                </div>
                {job.error ? <p className="mt-1 text-[var(--ink-3)]">{job.error}</p> : null}
                {job.streamUrl ? (
                  <a
                    href={job.streamUrl}
                    className="mt-2 inline-flex items-center gap-1.5 font-medium text-[var(--brand)] underline-offset-2 hover:underline"
                  >
                    <Download className="h-3.5 w-3.5" /> Download file
                  </a>
                ) : job.status === "completed" ? (
                  <p className="mt-1 text-[var(--ink-3)]">
                    File is ready, but the worker URL is not configured. Ask the admin to set WORKER_PUBLIC_URL.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-3">
            <SectionHeading title="Recent downloads" description="Metadata only. Files are deleted after you fetch them." />
            {history.length > 0 ? (
              <Button variant="ghost" size="sm" onClick={handleClear}>
                Clear
              </Button>
            ) : null}
          </div>

          {history.length === 0 ? (
            <EmptyState
              icon={Download}
              title="Nothing downloaded yet"
              description="Your downloads will be listed here with their format and size. The files themselves are never kept."
            />
          ) : (
            <ul className="surface divide-y divide-[var(--line)] overflow-hidden">
              {history.map((row) => {
                const Icon = KIND_ICON[row.kind] ?? Download;
                return (
                  <li key={row.id} className="flex gap-3 px-4 py-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface-2)] text-[var(--ink-3)]">
                      <Icon className="h-4 w-4" strokeWidth={1.7} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--ink)]">
                          {row.title || row.source_url}
                        </p>
                        {statusBadge(row.status)}
                      </div>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-[var(--ink-3)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {formatDate(row.created_at)}
                        </span>
                        {row.format ? <span>{row.format}</span> : null}
                        {row.size_bytes ? <span>{formatBytes(row.size_bytes)}</span> : null}
                      </p>
                      {row.error ? (
                        <p className="mt-0.5 text-[11.5px] text-[var(--ink-3)]">{row.error}</p>
                      ) : null}
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete this history entry"
                      onClick={() => handleDelete(row.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </Page>
  );
}
