import type { Result } from './palette.js'

const KEY = 'pobdeck:look:recent'
const MOST = 5

/** What was opened last in this browser, newest first, for the search to offer. */
export function readRecent(): Result[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(kept) ? kept : []
  } catch {
    return []
  }
}

export function addRecent({ type, id, title }: Omit<Result, 'excerpt'>) {
  if (!title.trim()) return
  const others = readRecent().filter((other) => other.type !== type || other.id !== id)
  const next = [{ type, id, title: title.slice(0, 200), excerpt: '' }, ...others].slice(0, MOST)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // It is only a shortcut.
  }
}
