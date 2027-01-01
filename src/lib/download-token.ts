import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Signed links for the direct download route. The POST handler reserves the
 * usage and returns a short-lived URL, so the browser can download the file
 * natively (no blob in memory) while the route stays closed to open proxying.
 */

function secret(): string | null {
  const value = process.env.DOWNLOAD_LINK_SECRET || process.env.WORKER_SHARED_SECRET
  return value && value.trim() ? value : null
}

function payload(url: string, expires: number, userId: string): string {
  return `${expires}\n${userId}\n${url}`
}

export function signDownloadToken(
  url: string,
  expires: number,
  userId: string
): string | null {
  const key = secret()
  if (!key) return null
  return createHmac('sha256', key).update(payload(url, expires, userId)).digest('hex')
}

export function verifyDownloadToken(
  url: string,
  expires: number,
  token: string,
  userId: string
): boolean {
  if (!Number.isFinite(expires) || expires * 1000 < Date.now()) return false
  const expected = signDownloadToken(url, expires, userId)
  if (!expected || !/^[0-9a-f]{64}$/.test(token)) return false
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(token, 'hex'))
}

/**
 * Token for the worker's streaming endpoint. The worker checks the same HMAC
 * with WORKER_SHARED_SECRET, so media links expire and cannot be guessed.
 * Payload: "worker\n<job id>\n<expires>".
 */
export function signWorkerToken(jobId: string, expires: number): string | null {
  const key = secret()
  if (!key) return null
  return createHmac('sha256', key).update(`worker\n${jobId}\n${expires}`).digest('hex')
}
