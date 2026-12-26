import { t, translateSummary } from '../../app/language.js'
import { useState } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { type Activity, type ChangeDetail } from '../../app/api.js'
import { useCommand } from '../../app/deck.js'
import { Dialog } from '../../app/dialog.js'
import { describe, formatTime } from '../../app/format.js'
import { Markdown } from '../../app/markdown.js'
import { compare } from '../../shared/merge.js'
import type { Content } from './saving.js'

const SHOWN = 100

const contentOf = (data: Record<string, unknown>): Content => ({
  title: String(data.title ?? ''),
  text: String(data.text ?? ''),
  icon: String(data.icon ?? ''),
  cover: (data.cover as string | null | undefined) ?? null,
})

/** Every version of one note, newest first, with what changed in each. */
export function NoteHistory({
  id,
  onBringBack,
  onClose,
}: {
  id: string
  onBringBack: (content: Content) => Promise<void>
  onClose: () => void
}) {
  const { data, error } = useCommand<{ activity: Activity[] }>('activity_list', {
    recordId: id,
    limit: SHOWN,
  })
  const [chosen, setChosen] = useState<string | null>(null)
  return (
    <Dialog title={t('History of this note')} size="side" onClose={onClose}>
      {(close) => (
        <>
          <ErrorMessage error={error} />
          <ol className="deck-rows">
            {data?.activity.map((entry, index) => (
              <li key={entry.id} className="grid gap-3">
                <button
                  type="button"
                  className="deck-text-button"
                  aria-expanded={chosen === entry.id}
                  onClick={() => setChosen(chosen === entry.id ? null : entry.id)}
                >
                  <span className="pds-label">{formatTime(entry.at)}</span>
                  <br />
                  <span className="pds-hint">
                    {translateSummary(entry.summary)} · {describe(entry.by)}{' '}
                    {index === 0 && ` · ${t('Now')}`}
                  </span>
                </button>
                {chosen === entry.id && (
                  <Version
                    entry={entry.id}
                    note={id}
                    isCurrent={index === 0}
                    onBringBack={async (content) => {
                      await onBringBack(content)
                      close()
                    }}
                  />
                )}
              </li>
            ))}
          </ol>
          {data?.activity.length === SHOWN && (
            <p className="pds-hint">
              {t('Only the last {count} changes are listed.', { count: SHOWN })}
            </p>
          )}
        </>
      )}
    </Dialog>
  )
}

function Version({
  entry,
  note,
  isCurrent,
  onBringBack,
}: {
  entry: string
  note: string
  isCurrent: boolean
  onBringBack: (content: Content) => Promise<void>
}) {
  const { data, error } = useCommand<{ activity: { changes: ChangeDetail[] }[] }>('activity_list', {
    id: entry,
  })
  const { busy, error: failed, run } = useAction()
  const [whole, setWhole] = useState(false)
  const change = data?.activity[0]?.changes.find(({ id }) => id === note)
  if (!change) return <ErrorMessage error={error} />
  const before = change.before && contentOf(change.before.data)
  const after = contentOf(change.after.data)
  const blocks = compare(before?.text ?? '', after.text)
  const isChanged = (block: (typeof blocks)[number]) => block.from.join() !== block.to.join()

  return (
    <div className="deck-panel grid gap-3">
      <ErrorMessage error={failed} />
      {whole ? (
        <>
          {after.title && <h3 className="pds-card-title">{after.title}</h3>}
          <Markdown text={after.text} />
        </>
      ) : (
        <>
          {before && before.title !== after.title && (
            <p className="break-words">
              <span className="pds-label">{t('Title')}</span>{' '}
              {before.title && <del>{before.title}</del>} <ins>{after.title || t('Untitled')}</ins>
            </p>
          )}
          {!blocks.some(isChanged) && <p className="pds-hint">{t('The words did not change.')}</p>}
          {blocks.filter(isChanged).map(({ from, to }, index) => (
            <div key={index} className="grid gap-2">
              {before && from.length > 0 && (
                <del className="deck-diff" aria-label={t('Before')}>
                  <Markdown text={from.join('\n\n')} />
                </del>
              )}
              {to.length > 0 && (
                <ins className="deck-diff" aria-label={t('After')}>
                  <Markdown text={to.join('\n\n')} />
                </ins>
              )}
            </div>
          ))}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {!isCurrent && (
          <button
            type="button"
            className="pds-button pds-button-sm pds-button-outline"
            disabled={busy}
            onClick={() => void run(() => onBringBack(after))}
          >
            {t(busy ? 'Bringing back…' : 'Bring back this version')}
          </button>
        )}
        <button
          type="button"
          className="pds-button pds-button-sm"
          aria-pressed={whole}
          onClick={() => setWhole(!whole)}
        >
          {t(whole ? 'Show what changed' : 'Show the whole note')}
        </button>
      </div>
    </div>
  )
}
