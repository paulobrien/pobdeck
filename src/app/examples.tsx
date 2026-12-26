import { EXAMPLE_WORDS } from '../shared/examples.js'
import { ErrorMessage, useAction } from './action.js'
import { runCommand } from './api.js'
import { useDeck } from './deck.js'
import { Dialog } from './dialog.js'
import { t } from './language.js'

let asked = false

/** Fills a deck that has never been used, in the language of the page. */
export async function fillNewDeck(): Promise<boolean> {
  if (asked) return false
  asked = true
  try {
    await runCommand('examples_add', { words: EXAMPLE_WORDS.map((word) => t(word)) })
  } catch (error) {
    // Another window may have done it first. The deck works without them, so it opens either way.
    console.warn('The examples were not added', error)
  }
  return true
}

export function ClearExamplesDialog({ onClose }: { onClose: () => void }) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const clear = (close: () => void) =>
    run(async () => {
      await runCommand('dashboard_edit', { action: 'clear_examples' })
      close()
      await refresh()
    })

  return (
    <Dialog title={t('Clear the examples?')} onClose={onClose}>
      {(close) => (
        <div className="grid gap-4">
          <p>
            {t(
              'The example tasks, events, habits, notes, tracked items and widgets will move to the trash, with anything you changed in them. What you added yourself is kept.',
            )}
          </p>
          <p className="pds-hint">
            {t(
              'Get started and the widgets for tasks, events, habits and notes stay. You can undo this from History.',
            )}
          </p>
          <ErrorMessage error={error} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="pds-button pds-button-outline" onClick={close}>
              {t('Cancel')}
            </button>
            <button
              type="button"
              className="pds-button pds-button-destructive"
              disabled={busy}
              onClick={() => void clear(close)}
            >
              {t(busy ? 'Clearing…' : 'Clear the examples')}
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
