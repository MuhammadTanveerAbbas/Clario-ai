import { Agent } from 'undici'
import {
  PUBLIC_URL_ERROR,
  isBlockedAddress,
  parsePublicHttpUrl,
  resolvePublicAddresses,
  type PublicAddress,
} from './public-url'

type LookupOptions = { all?: boolean; family?: number; hints?: number }
type LookupRecord = { address: string; family: number }
type LookupCallback = (
  error: Error | null,
  addressOrRecords: string | LookupRecord[],
  family?: number
) => void

function createPinnedDispatcher(url: URL, addresses: PublicAddress[]): Agent {
  const chosen = addresses.find((address) => !isBlockedAddress(address.address))
  if (!chosen) throw new Error(PUBLIC_URL_ERROR)

  return new Agent({
    connect: {
      servername: url.hostname,
      lookup: (_hostname: string, options: LookupOptions, callback: LookupCallback) => {
        const record = { address: chosen.address, family: chosen.family }
        if (options?.all) callback(null, [record])
        else callback(null, record.address, record.family)
      },
    },
  } as unknown as ConstructorParameters<typeof Agent>[0])
}

export interface PublicFetchResult {
  response: Response
  finalUrl: URL
  /** Call after the response body is consumed. Closes the socket pool. */
  close: () => void
}

/**
 * Fetch a public HTTP(S) URL safely: DNS is resolved once per hop and pinned,
 * every redirect hop is re-validated, and private/reserved addresses are
 * blocked. The caller owns the returned response body and must call close().
 */
export async function fetchPublicUrl(
  input: string,
  options: {
    signal: AbortSignal
    headers?: Record<string, string>
    maxRedirects?: number
  }
): Promise<PublicFetchResult> {
  const maxRedirects = options.maxRedirects ?? 5
  let currentUrl = input
  let dispatcher: Agent | null = null

  const closeCurrent = () => {
    dispatcher?.close()
    dispatcher = null
  }

  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const url = parsePublicHttpUrl(currentUrl)
      if (!url) throw new Error(PUBLIC_URL_ERROR)

      const addresses = await resolvePublicAddresses(url)
      closeCurrent()
      dispatcher = createPinnedDispatcher(url, addresses)
      const activeDispatcher = dispatcher

      const response = await fetch(url.toString(), {
        signal: options.signal,
        headers: options.headers,
        redirect: 'manual',
        dispatcher: activeDispatcher,
      } as RequestInit & { dispatcher: Agent })

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location) throw new Error('The URL redirected without a destination.')
        currentUrl = new URL(location, url).toString()
        continue
      }

      const pinned = dispatcher
      return {
        response,
        finalUrl: url,
        close: () => {
          pinned?.close()
          dispatcher = null
        },
      }
    }
  } catch (error) {
    closeCurrent()
    throw error
  }

  closeCurrent()
  throw new Error('The URL redirected too many times.')
}

/** Remaining bytes allowed, or throws when the cap is exceeded. */
export class DownloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`File is larger than the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`)
    this.name = 'DownloadTooLargeError'
  }
}
