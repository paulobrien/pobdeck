import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { ErrorMessage } from '../../app/action.js'
import { useCommand } from '../../app/deck.js'
import { t } from '../../app/language.js'
import { Markdown } from '../../app/markdown.js'
import { PageIcon } from '../../app/page-icon.js'
import { withoutMarks } from '../../shared/markdown.js'
import { addressOf, displayOf, type Note } from './notes.js'
import type { NoteSession } from './saving.js'
import { useSession, useSessionState } from './session.js'

/** The size of the text, where 1 is as in a widget. The smallest is as small as a caption. */
const LARGEST = 3
const SMALLEST = 0.86
/** For a note too long for one screen, which has to be scrolled anyway. */
const SCROLLING = 1.25
/** How many times to halve the gap between a size that fits and one that does not. */
const TRIES = 6
/** The narrowest a column may be, before its text is made larger or smaller. */
const COLUMN_PX = 272

/** Opens a note to be read from across a room, with the whole screen where the browser allows it. */
export function openDisplay(id: string) {
  // An iPhone has no such thing, and it is only an extra.
  document.documentElement.requestFullscreen?.().catch(() => {})
  window.location.hash = displayOf(id)
}

/** A note alone on the screen, in the largest text that fits without scrolling. */
export function NoteDisplay({ id }: { id: string }) {
  const { data, error, code } = useCommand<{ notes: Note[] }>('notes_list', { id })
  const session = useSession(id, data?.notes[0])
  useStayAwake()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      window.location.hash = addressOf(id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [id])
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    },
    [],
  )

  const close = (
    <a
      href={addressOf(id)}
      className="pds-button pds-icon-button"
      aria-label={t('Close display mode')}
      title={t('Close display mode')}
    >
      <X aria-hidden="true" />
    </a>
  )
  if (session) return <Shown session={session}>{close}</Shown>
  return (
    <div className="deck-display">
      <header>
        <h1 className="sr-only">{t('Display mode')}</h1>
        {code === 'not_found' ? (
          <p>{t('This note is not on the deck. It may be in the trash, under History.')}</p>
        ) : (
          <ErrorMessage error={error} />
        )}
        {close}
      </header>
    </div>
  )
}

function Shown({ session, children }: { session: NoteSession; children: React.ReactNode }) {
  const { title, icon, text } = useSessionState(session).mine
  const page = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const frame = page.current!
    const refit = () => fit(frame, frame.firstElementChild as HTMLElement)
    // It calls this once at the start too.
    const observer = new ResizeObserver(refit)
    observer.observe(frame)
    refit()
    // Neither of these events reaches the page from what it happens to.
    frame.addEventListener('load', refit, true)
    frame.addEventListener('toggle', refit, true)
    document.fonts.addEventListener('loadingdone', refit)
    return () => {
      observer.disconnect()
      frame.removeEventListener('load', refit, true)
      frame.removeEventListener('toggle', refit, true)
      document.fonts.removeEventListener('loadingdone', refit)
    }
  }, [text])

  return (
    <article className="deck-display">
      <header>
        <h1 className="sr-only">{t('Notes')}</h1>
        {/* The text's own headings start at the third level. */}
        <h2 className={title ? undefined : 'sr-only'}>
          <PageIcon icon={icon} />
          {title || withoutMarks(text).split('\n')[0] || t('Untitled')}
        </h2>
        {children}
      </header>
      <div ref={page} className="deck-display-page">
        <Markdown text={text} />
      </div>
    </article>
  )
}

/** Finds the largest text, and then the fewest columns, that show everything at once. */
function fit(page: HTMLElement, content: HTMLElement) {
  const { clientWidth: width, clientHeight: height } = page
  if (width === 0 || height === 0) return

  const draw = (scale: number, columns: number, scrolls = false) => {
    content.style.zoom = `${scale}`
    content.style.columnCount = `${columns}`
    content.style.height = scrolls ? 'auto' : `${height / scale}px`
    content.style.setProperty('--deck-display-columns', `${columns}`)
    content.style.setProperty('--deck-display-height', `${height / scale}px`)
  }
  const choices = (scale: number) => {
    const most = Math.max(1, Math.floor(width / scale / COLUMN_PX))
    return Array.from({ length: most }, (_, index) => index + 1)
  }
  const isWide = (element: Element) => element.scrollWidth > element.clientWidth + 1
  const tablesFit = () => ![...content.querySelectorAll('.deck-prose-table')].some(isWide)
  /** What does not fit goes into more columns at the side, or below if it cannot be divided. */
  const columnsFor = (scale: number) =>
    choices(scale).find((columns) => {
      draw(scale, columns)
      return !isWide(content) && content.scrollHeight <= content.clientHeight + 1 && tablesFit()
    })

  let best: [scale: number, columns: number] | null = null
  const attempt = (scale: number) => {
    const columns = columnsFor(scale)
    if (columns) best = [scale, columns]
    return columns !== undefined
  }
  if (!attempt(LARGEST) && attempt(SMALLEST)) {
    let [fits, tooLarge] = [SMALLEST, LARGEST]
    for (let index = 0; index < TRIES; index++) {
      const middle = (fits + tooLarge) / 2
      if (attempt(middle)) fits = middle
      else tooLarge = middle
    }
  }
  page.toggleAttribute('data-scrolls', best === null)
  if (best) return draw(...(best as [number, number]))
  // Too long for one screen, so it is a comfortable size, in columns to need the least scrolling.
  const columns = choices(SCROLLING).findLast((count) => {
    draw(SCROLLING, count, true)
    return tablesFit()
  })
  draw(SCROLLING, columns ?? 1, true)
}

/** Keeps the screen from going dark. The browser lets go whenever the page is hidden. */
function useStayAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let here = true
    const hold = async () => {
      if (document.hidden) return
      try {
        const held = await navigator.wakeLock?.request('screen')
        if (here) lock = held ?? null
        else await held?.release()
      } catch {
        // Refused, such as when the battery is low. The note is still there to read.
      }
    }
    void hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      here = false
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [])
}
