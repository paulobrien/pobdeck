import { CommandError } from './commands/errors.js'

const MAX_REDIRECTS = 3
const TIMEOUT_MS = 10_000

const refuse = (message: string) => new CommandError('invalid_input', message)

export interface Problems {
  /** With the {count} that the site answered. */
  refused: string
  failed: string
  tooLarge: string
}

/** Public web addresses only: no other ports, sign-in details, bare IP addresses or local names. */
export function checkAddress(address: string | URL): URL {
  const url = new URL(address)
  const { hostname } = url
  const local = /(^|\.)(localhost|local|internal|lan|home|arpa|test|onion)\.?$/.test(hostname)
  if (
    url.protocol !== 'https:' ||
    url.port !== '' ||
    url.username !== '' ||
    url.password !== '' ||
    local ||
    !hostname.includes('.') ||
    hostname.startsWith('[') ||
    /^[\d.]+$/.test(hostname)
  ) {
    throw refuse('Use a public web address that starts with https://.')
  }
  return url
}

/**
 * Downloads something from the web. Every redirect is checked like the first address. Errors never
 * contain the address, which can be a secret. `bytes` is null if the site says nothing has changed.
 */
export async function fetchPublic(
  address: string,
  {
    says,
    accept,
    maxBytes,
    headers = {},
    secret = false,
  }: {
    /** What to say if it cannot be read. Written out, so that the page can translate them. */
    says: Problems
    accept: string
    maxBytes: number
    headers?: Record<string, string>
    /** True if the request has a key in it, so it must not follow a redirect to another site. */
    secret?: boolean
  },
): Promise<{ bytes: Uint8Array | null; headers: Headers }> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  let url = checkAddress(address)
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await fetch(url, {
        redirect: 'manual',
        signal,
        headers: { Accept: accept, 'User-Agent': 'BotDeck', ...headers },
      })
      if (response.status === 304) return { bytes: null, headers: response.headers }
      const next = response.headers.get('Location')
      if (response.status >= 300 && response.status < 400 && next) {
        await response.body?.cancel()
        const to = checkAddress(new URL(next, url))
        if (secret && to.origin !== url.origin) {
          throw refuse(
            'The site sent the deck to another one, so it stopped, to keep your key safe.',
          )
        }
        url = to
        continue
      }
      if (!response.ok || !response.body) {
        await response.body?.cancel()
        throw new CommandError('invalid_input', says.refused, { count: response.status })
      }
      return {
        bytes: await readUpTo(response.body, maxBytes, says.tooLarge),
        headers: response.headers,
      }
    }
  } catch (error) {
    if (error instanceof CommandError) throw error
    throw refuse(says.failed)
  }
  throw refuse('That address redirects too many times.')
}

async function readUpTo(body: ReadableStream<Uint8Array>, limit: number, tooLarge: string) {
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of body) {
    size += chunk.byteLength
    // Leaving the loop cancels the download.
    if (size > limit) {
      throw refuse(tooLarge)
    }
    chunks.push(chunk)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}
