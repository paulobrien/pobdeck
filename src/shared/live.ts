/** Choosing values from a JSON reply, and turning them into something to show. */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

type Step =
  | { kind: 'key'; key: string }
  | { kind: 'index'; index: number }
  /** The first item whose `key` is this, which stays right when a list changes order. */
  | { kind: 'where'; key: string; value: string | number | boolean }

const NAME = /^[^.[\]"=\s][^.[\]"=]*/
const QUOTED = /^"(?:[^"\\]|\\.)*"/
const LITERAL = /^(?:"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|true|false)(?=\])/

/**
 * Reads a path such as `main.temp`, `items[0].name`, `items[-1]`, `attributes["my key"]` or
 * `sensors[id="kitchen"].state`. Empty means the whole reply. Null if it is not a path.
 */
export function parsePath(path: string): Step[] | null {
  const steps: Step[] = []
  let rest = path.trim()
  const take = (pattern: RegExp) => {
    const found = pattern.exec(rest)?.[0]
    if (found !== undefined) rest = rest.slice(found.length)
    return found
  }
  while (rest) {
    if (take(/^\[/) !== undefined) {
      const index = take(/^-?\d+(?=\])/)
      const quoted = index === undefined ? take(QUOTED) : undefined
      const key = quoted === undefined ? undefined : readText(quoted)
      const name = index === undefined && quoted === undefined ? take(NAME) : key
      if (index !== undefined) steps.push({ kind: 'index', index: Number(index) })
      else if (name === undefined || name === null) return null
      else if (take(/^=/) !== undefined) {
        const literal = take(LITERAL)
        if (literal === undefined) return null
        const value = literal.startsWith('"') ? readText(literal) : JSON.parse(literal)
        if (value === null) return null
        steps.push({ kind: 'where', key: name, value })
      } else if (quoted !== undefined) steps.push({ kind: 'key', key: name })
      else return null
      if (take(/^\]/) === undefined) return null
    } else {
      if (steps.length > 0 && take(/^\./) === undefined) return null
      const key = take(NAME)
      if (key === undefined) return null
      steps.push({ kind: 'key', key: key.trimEnd() })
    }
  }
  return steps
}

function readText(quoted: string): string | null {
  try {
    return JSON.parse(quoted) as string
  } catch {
    return null
  }
}

const isObject = (value: Json | undefined): value is { [key: string]: Json } =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The part of a reply at a path, or undefined if there is none. `length` counts a list. */
export function pick(value: Json | undefined, path: string): Json | undefined {
  const steps = parsePath(path)
  if (!steps) return undefined
  let at = value
  for (const step of steps) {
    if (step.kind === 'key') {
      if (Array.isArray(at)) at = step.key === 'length' ? at.length : undefined
      else at = isObject(at) && Object.hasOwn(at, step.key) ? at[step.key] : undefined
    } else if (!Array.isArray(at)) return undefined
    else if (step.kind === 'index') at = at.at(step.index)
    else {
      const { key, value } = step
      at = at.find((item) => isObject(item) && Object.hasOwn(item, key) && item[key] === value)
    }
    if (at === undefined) return undefined
  }
  return at
}

/** The path of something inside what `path` leads to. */
export function extendPath(path: string, key: string | number): string {
  if (typeof key === 'number') return `${path}[${key}]`
  if (NAME.exec(key)?.[0] !== key || key !== key.trim()) return `${path}[${JSON.stringify(key)}]`
  return path ? `${path}.${key}` : key
}

/** Fields that usually say which item of a list this is. */
const NAMES_OF_ITEMS = ['id', 'entity_id', 'uuid', 'key', 'slug', 'code', 'symbol', 'name']

/** The path of one item in a list: by its own id if it has one, as its place can change. */
export function itemPath(path: string, list: Json[], index: number): string {
  const item = list[index]
  if (isObject(item)) {
    for (const key of NAMES_OF_ITEMS) {
      const value = Object.hasOwn(item, key) ? item[key] : undefined
      if (typeof value !== 'string' && typeof value !== 'number') continue
      const same = list.filter((other) => isObject(other) && other[key] === value)
      if (same.length === 1) return `${path}[${key}=${JSON.stringify(value)}]`
    }
  }
  return extendPath(path, index)
}

/** Many services send numbers as text, such as "21.5". */
export function toNumber(value: Json | undefined): number | null {
  if (typeof value === 'number') return value
  if (typeof value !== 'string' || !/^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(value)) {
    return null
  }
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const MILLISECONDS_FROM = 1e11

/** A moment, in milliseconds, from ISO text or from seconds or milliseconds since 1970. */
export function toTime(value: Json | undefined): number | null {
  const number = toNumber(value)
  if (number !== null) return Math.abs(number) < MILLISECONDS_FROM ? number * 1000 : number
  if (typeof value !== 'string' || !/\d/.test(value)) return null
  const time = Date.parse(value)
  return Number.isNaN(time) ? null : time
}

/** A date with no time, which must not shift with a time zone. */
export const isPlainDate = (value: Json | undefined): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

export const TESTS = ['is', 'is_not', 'contains', 'above', 'below', 'empty'] as const
export type Test = (typeof TESTS)[number]

/** Whether a value passes a test, such as being above 25. Case does not matter in text. */
export function passes(value: Json | undefined, test: Test, against: string): boolean {
  const empty =
    value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)
  if (test === 'empty') return empty
  const number = toNumber(value)
  const limit = toNumber(against)
  if (test === 'above') return number !== null && limit !== null && number > limit
  if (test === 'below') return number !== null && limit !== null && number < limit
  const text = asText(value).toLowerCase()
  const wanted = against.trim().toLowerCase()
  if (test === 'contains') return !empty && text.includes(wanted)
  const same = number !== null && limit !== null ? number === limit : text === wanted
  return test === 'is' ? same : !same
}

/** A value as plain text. */
export const asText = (value: Json | undefined): string =>
  value === undefined || value === null
    ? ''
    : typeof value === 'object'
      ? JSON.stringify(value)
      : String(value)

/** Orders values as numbers if they both are, then as text. Missing ones go last either way. */
export function compare(a: Json | undefined, b: Json | undefined, descending: boolean): number {
  const missing = (value: Json | undefined) => value === undefined || value === null || value === ''
  if (missing(a) || missing(b)) return Number(missing(a)) - Number(missing(b))
  const [first, second] = [toNumber(a), toNumber(b)]
  const order =
    first !== null && second !== null
      ? first - second
      : asText(a).localeCompare(asText(b), 'en', { sensitivity: 'base' })
  return descending ? -order : order
}

export interface Rule {
  test: Test
  value: string
  show: string
  colour: string
}

/** The first rule that a value passes. */
export const findRule = <Kind extends Rule>(rules: Kind[], value: Json | undefined) =>
  rules.find((rule) => passes(value, rule.test, rule.value))

/**
 * A copy of a reply that is short enough for an agent to read. Long lists keep their first items
 * and long text its start.
 */
export function shorten(value: Json, maxLength: number): { value: Json; shortened: boolean } {
  if (JSON.stringify(value).length <= maxLength) return { value, shortened: false }
  for (const [items, text, keys] of [
    [50, 1000, 200],
    [10, 300, 100],
    [3, 100, 50],
    [1, 50, 25],
  ] as const) {
    const trim = (part: Json, depth: number): Json => {
      if (typeof part === 'string') return part.length > text ? `${part.slice(0, text)}…` : part
      if (typeof part !== 'object' || part === null) return part
      if (depth > 8) return '…'
      if (Array.isArray(part)) return part.slice(0, items).map((item) => trim(item, depth + 1))
      return Object.fromEntries(
        Object.entries(part)
          .slice(0, keys)
          .map(([key, item]) => [key, trim(item, depth + 1)]),
      )
    }
    const shorter = trim(value, 0)
    if (JSON.stringify(shorter).length <= maxLength) return { value: shorter, shortened: true }
  }
  return { value: '…', shortened: true }
}
