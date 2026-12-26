const SECOND = 1000
const MINUTE = 60 * SECOND

/** How often the page looks at the clock. It asks for changes no more often than this. */
export const TICK_MS = 3 * SECOND

/**
 * How long to leave between asking for changes. Each time is a request, and Cloudflare's free plan
 * allows 100,000 a day, of which a screen left on would use almost a third at the quickest pace.
 */
export const paceAfter = (idleMs: number): number =>
  idleMs < MINUTE ? TICK_MS : idleMs < 10 * MINUTE ? 10 * SECOND : 30 * SECOND
