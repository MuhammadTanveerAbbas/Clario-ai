/**
 * YouTube transcript engine.
 * Retrieves real caption tracks only. It never fabricates a transcript.
 * Strategy (in order):
 *  1. Timedtext JSON via caption tracks (fastest, most reliable)
 *  2. Innertube engagement panel transcript
 * If both fail it returns an "unavailable" result with a reason, and callers
 * must show an error instead of summarizing invented content.
 */

import { Innertube } from 'youtubei.js';
import { formatTranscriptParts } from './transcript';
import { extractVideoId } from './youtube-url';

export { extractVideoId };

export interface VideoMetadata {
  title: string;
  author: string;
  thumbnail: string;
  duration: number | null;
  viewCount: string | null;
}

export type TranscriptMethod = 'captions' | 'auto_captions' | 'unavailable';

export interface TranscriptResult {
  text: string;
  method: TranscriptMethod;
  language: string;
  segmentCount: number;
  reason?: 'no_captions' | 'fetch_failed';
}

export interface YouTubeEngineResult {
  videoId: string;
  transcript: TranscriptResult;
  metadata: VideoMetadata;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Method 1: Timedtext JSON ────────────────────────────────────────────────

interface CaptionTrack {
  base_url?: string;
  language_code?: string;
  kind?: string;
  name?: { text?: string };
}

function isAuto(t: CaptionTrack): boolean {
  if (t.kind === 'asr') return true;
  const l = t.name?.text?.toLowerCase() ?? '';
  return l.includes('auto-generated') || l.includes('automatic');
}

function pickTrack(tracks: CaptionTrack[]): CaptionTrack | null {
  if (!tracks?.length) return null;
  const en = tracks.filter((t) => (t.language_code ?? '').toLowerCase().startsWith('en'));
  const pool = en.length ? en : tracks;
  return pool.find((t) => !isAuto(t)) ?? pool[0] ?? tracks[0];
}

async function viaTimedText(yt: Innertube, videoId: string): Promise<TranscriptResult | null> {
  let info;
  try { info = await yt.getBasicInfo(videoId); } catch { return null; }

  const tracks = info.captions?.caption_tracks as CaptionTrack[] | undefined;
  if (!tracks?.length) return null;

  const track = pickTrack(tracks);
  if (!track?.base_url) return null;

  const url = track.base_url.includes('fmt=')
    ? track.base_url.replace(/fmt=[^&]+/i, 'fmt=json3')
    : `${track.base_url}&fmt=json3`;

  for (let i = 0; i < 3; i++) {
    if (i > 0) await sleep(600 * i);
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(20_000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Clario/1.0)' },
      });
      if (!res.ok) { if (res.status >= 500) continue; return null; }
      const data = await res.json() as { events?: Array<{ segs?: Array<{ utf8?: string }> }> };
      const parts: string[] = [];
      let segs = 0;
      for (const ev of data.events ?? []) {
        if (!ev.segs?.length) continue;
        segs++;
        for (const s of ev.segs) { if (s.utf8) parts.push(s.utf8); }
      }
      const text = formatTranscriptParts(parts);
      if (text.length < 30) return null;
      return { text, method: isAuto(track) ? 'auto_captions' : 'captions', language: track.language_code ?? 'en', segmentCount: segs || parts.length };
    } catch { continue; }
  }
  return null;
}

// ─── Method 2: Engagement panel ─────────────────────────────────────────────

async function viaEngagementPanel(yt: Innertube, videoId: string): Promise<TranscriptResult | null> {
  try {
    const info = await yt.getInfo(videoId);
    let td = await info.getTranscript();

    // Try to select English
    const langs = td.languages ?? [];
    const enPref = ['English', 'English (United States)', 'English (auto-generated)'];
    for (const p of enPref) {
      if (langs.includes(p) && td.selectedLanguage !== p) {
        td = await td.selectLanguage(p);
        break;
      }
    }

    const segs = td.transcript?.content?.body?.initial_segments ?? [];
    const parts = segs
      .map((s: { snippet?: { text?: string } }) => s.snippet?.text ?? '')
      .filter(Boolean);
    if (!parts.length) return null;

    const text = formatTranscriptParts(parts);
    if (text.length < 30) return null;

    const lang = String(td.selectedLanguage ?? 'en');
    const auto = lang.toLowerCase().includes('auto') || lang.toLowerCase().includes('asr');
    return { text, method: auto ? 'auto_captions' : 'captions', language: lang, segmentCount: parts.length };
  } catch { return null; }
}

// ─── Public API ──────────────────────────────────────────────────────────────

export async function fetchTranscript(videoId: string): Promise<TranscriptResult> {
  // Init Innertube (retry once)
  let yt: Innertube | null = null;
  for (let i = 0; i < 2; i++) {
    try {
      yt = await Innertube.create({ retrieve_player: true, generate_session_locally: true });
      break;
    } catch { if (i === 0) await sleep(1000); }
  }

  if (yt) {
    const t1 = await viaTimedText(yt, videoId);
    if (t1) return t1;

    const t2 = await viaEngagementPanel(yt, videoId);
    if (t2) return t2;
  }

  return {
    text: '',
    method: 'unavailable',
    language: 'en',
    segmentCount: 0,
    reason: yt ? 'no_captions' : 'fetch_failed',
  };
}

export async function fetchVideoMetadata(videoId: string): Promise<VideoMetadata> {
  const endpoints = [
    `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
    `https://noembed.com/embed?url=https://www.youtube.com/watch?v=${videoId}`,
  ];
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, { signal: AbortSignal.timeout(8_000) });
      if (!res.ok) continue;
      const d = await res.json() as { title?: string; author_name?: string; thumbnail_url?: string };
      if (d.title) return {
        title: d.title,
        author: d.author_name ?? '',
        thumbnail: d.thumbnail_url ?? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        duration: null,
        viewCount: null,
      };
    } catch { continue; }
  }
  return { title: '', author: '', thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`, duration: null, viewCount: null };
}

export async function analyzeVideo(videoId: string): Promise<YouTubeEngineResult> {
  const [tr, mr] = await Promise.allSettled([fetchTranscript(videoId), fetchVideoMetadata(videoId)]);
  return {
    videoId,
    transcript: tr.status === 'fulfilled' ? tr.value : {
      text: '',
      method: 'unavailable',
      language: 'en',
      segmentCount: 0,
      reason: 'fetch_failed',
    },
    metadata: mr.status === 'fulfilled' ? mr.value : { title: '', author: '', thumbnail: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`, duration: null, viewCount: null },
  };
}
