/**
 * Shared downloader settings. The app routes, the page and the worker docs
 * read from these values, so limits are defined once.
 */

export const MAX_DOWNLOAD_BYTES = 500 * 1024 * 1024 // 500 MB
export const DOWNLOAD_LINK_TTL_SECONDS = 300 // 5 minutes

export type DownloadKind = 'image' | 'pdf' | 'file'

/** Content types the direct download route will stream. */
export function isAllowedContentType(kind: DownloadKind, contentType: string): boolean {
  const type = contentType.toLowerCase().split(';')[0].trim()
  if (kind === 'image') return type.startsWith('image/')
  if (kind === 'pdf') return type === 'application/pdf'
  return (
    type.startsWith('image/') ||
    type.startsWith('audio/') ||
    type.startsWith('video/') ||
    type.startsWith('text/') ||
    type === 'application/pdf' ||
    type === 'application/json' ||
    type === 'application/zip' ||
    type === 'application/octet-stream' ||
    type === 'application/msword' ||
    type.startsWith('application/vnd.') ||
    type === 'application/epub+zip'
  )
}

export interface MediaFormat {
  id: string
  label: string
  group: 'audio' | 'video'
  ext: string
}

/** Format ids understood by BOTH the app and the worker (worker/app/download.py). */
export const MEDIA_FORMATS: MediaFormat[] = [
  { id: 'audio_mp3', label: 'Audio · MP3', group: 'audio', ext: 'mp3' },
  { id: 'audio_m4a', label: 'Audio · M4A', group: 'audio', ext: 'm4a' },
  { id: 'audio_opus', label: 'Audio · Opus', group: 'audio', ext: 'opus' },
  { id: 'audio_wav', label: 'Audio · WAV', group: 'audio', ext: 'wav' },
  { id: 'video_mp4_best', label: 'Video · MP4 (best)', group: 'video', ext: 'mp4' },
  { id: 'video_mp4_1080', label: 'Video · MP4 1080p', group: 'video', ext: 'mp4' },
  { id: 'video_mp4_720', label: 'Video · MP4 720p', group: 'video', ext: 'mp4' },
  { id: 'video_mp4_480', label: 'Video · MP4 480p', group: 'video', ext: 'mp4' },
  { id: 'video_webm', label: 'Video · WebM', group: 'video', ext: 'webm' },
]

export const DEFAULT_MEDIA_FORMAT = 'video_mp4_best'

export function isMediaFormat(id: string): boolean {
  return MEDIA_FORMATS.some((format) => format.id === id)
}
