import { z } from 'zod'
import { addDays } from '../../shared/dates.js'
import { CommandError } from '../../worker/commands/errors.js'
import { checkAddress, fetchPublic } from '../../worker/fetch.js'

const MAX_BYTES = 512 * 1024
const MAX_SECRET = 4000
const MAX_HEADERS = 5
/** Shorter ones would match ordinary words in a reply. */
const HIDDEN_FROM = 6

export const SIGN_INS = ['none', 'bearer', 'basic', 'query'] as const

/** Those that say how a request travels, or who it is from, are not the owner's to set. */
const RESERVED =
  /^(host|connection|content-.*|transfer-encoding|upgrade|te|trailer|expect|accept-encoding|proxy-.*|x-forwarded-.*|x-real-ip|cf-(?!access-client-).*)$/i

const secret = z
  .string()
  .trim()
  .max(MAX_SECRET)
  .regex(/^[\x20-\x7e]*$/, 'A key can only have ordinary letters, numbers and signs.')

/** How to sign in to a service. The secret parts are never returned. */
export const signInSchema = z
  .object({
    kind: z.enum(SIGN_INS),
    name: z
      .string()
      .trim()
      .max(200)
      .default('')
      .describe('The username, or what the key is called in the address.'),
    // A password can hold any letter, and is encoded before it is sent.
    secret: z.string().max(MAX_SECRET).default(''),
    headers: z
      .array(
        z.object({
          name: z
            .string()
            .trim()
            .max(100)
            .regex(/^[\w!#$%&'*+.^`|~-]+$/, 'Give each header a name with no spaces in it.')
            .refine((name) => !RESERVED.test(name), 'That header cannot be set.'),
          value: secret.min(1, 'Give each header a value.'),
        }),
      )
      .max(MAX_HEADERS)
      .default([]),
  })
  .superRefine(({ kind, name, secret: key }, context) => {
    const refuse = (message: string) => context.addIssue({ code: 'custom', message })
    if (kind === 'bearer' && !key.trim()) refuse('Enter the key.')
    if (kind === 'bearer' && !secret.safeParse(key).success) {
      refuse('A key can only have ordinary letters, numbers and signs.')
    }
    if (kind === 'basic' && (!name || name.includes(':'))) refuse('Enter the username.')
    if (kind === 'query' && (!name || !key)) refuse('Enter the key and what it is called.')
  })
export type SignIn = z.infer<typeof signInSchema>

export const hasSecret = ({ kind, headers }: SignIn) => kind !== 'none' || headers.length > 0

const PROBLEMS = {
  refused:
    'The service answered with status {count}. Check the address, what to read and the sign-in.',
  failed: 'The service could not be reached, or took too long.',
  tooLarge: `The reply is too large. It can be up to ${MAX_BYTES / 1024} KB, so ask for less.`,
}

/** Checks where a service is, and drops a slash from its end. */
export function readAddress(address: string): URL {
  const url = URL.parse(address.trim())
  if (!url) {
    throw new CommandError('invalid_input', 'Use a public web address that starts with https://.')
  }
  checkAddress(url)
  if (url.search || url.hash) {
    throw new CommandError('invalid_input', 'Put anything after a ? in what to read, not here.')
  }
  return url
}

/** Puts dates in a path. {today}, {today-7} and {today+7} are days on the owner's calendar. */
export const fillPath = (path: string, today: string) =>
  path.replace(/\{today(?:([+-])(\d{1,4}))?\}/g, (_, sign?: string, days?: string) =>
    addDays(today, sign ? Number(`${sign}${days}`) : 0),
  )

const base64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)))

/** A secret as it is sent, and as a reply could repeat it: in an address, or inside JSON. */
function waysToWrite(secret: string): string[] {
  const trimmed = secret.trim()
  const plain = [secret, trimmed, encodeURIComponent(trimmed)]
  const inAddress = new URLSearchParams({ k: trimmed }).toString().slice(2)
  const all = [...plain, inAddress].flatMap((text) => {
    const inJson = JSON.stringify(text).slice(1, -1)
    return [text, inJson, inJson.replaceAll('/', '\\/')]
  })
  // The longest first, so that no end of one is left behind.
  return [...new Set(all)].sort((a, b) => b.length - a.length)
}

/** Asks a service for some JSON. Neither the address nor the sign-in is in any error. */
export async function requestJson(
  source: { address: string; signIn: SignIn },
  path: string,
  today: string,
): Promise<string> {
  const { signIn } = source
  const base = readAddress(source.address)
  const url = new URL(base.href.replace(/\/$/, '') + fillPath(path, today))
  // The path starts with / or ?, so this is only to be sure that a key goes nowhere else.
  if (url.origin !== base.origin) {
    throw new CommandError('invalid_input', 'What to read must start with / or ?.')
  }
  const headers: Record<string, string> = Object.fromEntries(
    signIn.headers.map(({ name, value }) => [name, value]),
  )
  const hidden = [signIn.secret, ...signIn.headers.map(({ value }) => value)]
  if (signIn.kind === 'bearer') headers['Authorization'] = `Bearer ${signIn.secret.trim()}`
  if (signIn.kind === 'basic') {
    const pair = base64(`${signIn.name}:${signIn.secret}`)
    headers['Authorization'] = `Basic ${pair}`
    hidden.push(pair)
  }
  if (signIn.kind === 'query') url.searchParams.set(signIn.name, signIn.secret)

  const { bytes } = await fetchPublic(url.href, {
    says: PROBLEMS,
    accept: 'application/json, */*;q=0.1',
    maxBytes: MAX_BYTES,
    headers,
    secret: hasSecret(signIn),
  })
  let body = new TextDecoder().decode(bytes ?? new Uint8Array())
  // Some services repeat the request in the reply, and agents can read replies.
  for (const text of hidden.flatMap(waysToWrite)) {
    if (text.length >= HIDDEN_FROM) body = body.replaceAll(text, '•••')
  }
  try {
    JSON.parse(body)
  } catch {
    throw new CommandError(
      'invalid_input',
      'The reply was not JSON. Check that this address is for the service’s API.',
    )
  }
  return body
}
