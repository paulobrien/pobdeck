import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { CommandFailure, runCommand } from '../../app/api.js'
import { SampleContext, useDeck, type NamedValue } from '../../app/deck.js'
import { translate } from '../../app/language.js'
import { pick, type Json } from '../../shared/live.js'

export interface Reply {
  /** Undefined until the first reply. */
  data: Json | undefined
  readAt: string | null
  /** Why the last try failed. The data is then from before. */
  error: string | null
}

const RETRY_SECONDS = 30
/** Before the id of a reading for custom HTML, which may get less than the page does. */
const FOR_HTML = 'html/'
const START: Reply = { data: undefined, readAt: null, error: null }

/** One reading, shared by every widget that shows it, so the deck is asked once. */
class Reading {
  reply = START
  readonly #listeners = new Set<() => void>()
  #timer: ReturnType<typeof setTimeout> | undefined
  #loading = false
  #again = false

  constructor(private readonly id: string) {}

  listen = (listener: () => void) => {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
      if (this.#listeners.size === 0) clearTimeout(this.#timer)
    }
  }

  load = async () => {
    // Asked again meanwhile, so what is on its way may already be out of date.
    if (this.#loading) return void (this.#again = true)
    this.#loading = true
    clearTimeout(this.#timer)
    let wait = RETRY_SECONDS
    try {
      const have = this.reply.readAt
      const answer = await runCommand<{
        body: string | null
        readAt: string | null
        error: string | null
        wait: number
      }>('live_data', {
        reading: this.id.replace(FOR_HTML, ''),
        have,
        forHtml: this.id.startsWith(FOR_HTML),
      })
      const { readAt, error } = answer
      const data =
        readAt !== null && readAt === have
          ? this.reply.data
          : answer.body === null
            ? undefined
            : (JSON.parse(answer.body) as Json)
      this.#set({ data, readAt, error: error && translate(error) })
      wait = answer.wait
    } catch (failure) {
      const { message } = failure as Error
      const gone = failure instanceof CommandFailure && failure.code === 'not_found'
      this.#set({ ...(gone ? START : this.reply), error: message })
    }
    this.#loading = false
    if (this.#again) {
      this.#again = false
      return void this.load()
    }
    if (this.#listeners.size > 0) this.#timer = setTimeout(this.#wake, wait * 1000)
  }

  /** Nobody is looking at a hidden page, so it waits until somebody is. */
  #wake = () => {
    if (!document.hidden) return void this.load()
    document.addEventListener('visibilitychange', this.#wake, { once: true })
  }

  #set(reply: Reply) {
    this.reply = reply
    for (const listener of this.#listeners) listener()
  }
}

const readings = new Map<string, Reading>()

function findReading(id: string): Reading {
  const reading = readings.get(id) ?? new Reading(id)
  readings.set(id, reading)
  return reading
}

/** What several readings say, kept up to date while the page is open. */
export function useReplies(ids: string[]): Map<string, Reply> {
  const { revision } = useDeck()
  const sample = useContext(SampleContext)?.live_data
  const key = [...new Set(sample ? [] : ids.filter(Boolean))].sort().join('\n')
  const shown = useMemo(() => (key ? key.split('\n').map(findReading) : []), [key])
  const listen = useCallback(
    (listener: () => void) => {
      const stops = shown.map((reading) => reading.listen(listener))
      return () => stops.forEach((stop) => stop())
    },
    [shown],
  )
  const last = useRef<Reply[]>([])
  const replies = useSyncExternalStore(listen, () => {
    const next = shown.map(({ reply }) => reply)
    const same =
      next.length === last.current.length && next.every((r, at) => r === last.current[at])
    return same ? last.current : (last.current = next)
  })
  // The owner may have just changed the connection.
  useEffect(() => shown.forEach((reading) => void reading.load()), [shown, revision])
  return useMemo(
    () =>
      sample
        ? new Map(ids.map((id) => [id, { ...START, data: sample({}) as Json, readAt: '' }]))
        : new Map(key ? key.split('\n').map((id, at) => [id, replies[at] ?? START]) : []),
    // A sample never changes.
    [key, replies],
  )
}

export const useReply = (id: string): Reply => useReplies([id]).get(id) ?? START

/** For custom HTML: each value by its name, or null while there is none. */
export function useNamedValues(wanted: NamedValue[]): Record<string, unknown> {
  const replies = useReplies(wanted.map(({ reading }) => FOR_HTML + reading))
  const values = wanted.map(({ name, reading, value }) => [
    name,
    pick(replies.get(FOR_HTML + reading)?.data, value) ?? null,
  ])
  return Object.fromEntries(values) as Record<string, unknown>
}

/** Now, to the minute, for saying how long ago something was. */
export function useMinute(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [active])
  return now
}
