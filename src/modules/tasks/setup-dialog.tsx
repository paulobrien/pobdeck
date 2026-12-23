import { ArrowDown, ArrowUp } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { useDeck } from '../../app/deck.js'
import { Dialog } from '../../app/dialog.js'
import { ColourSelect } from '../../app/fields.js'
import { t } from '../../app/language.js'
import type { Category, Column } from './tasks.js'

/** Changes save as they are made, like the rest of the board. */
export function SetupDialog({
  columns,
  categories,
  onClose,
}: {
  columns: Column[]
  categories: Category[]
  onClose: () => void
}) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const save = (command: string, input: object) =>
    run(async () => {
      await runCommand(command, input)
      await refresh()
    })
  const open = columns.filter(({ done }) => !done)

  return (
    <Dialog title={t('Columns and categories')} onClose={onClose}>
      {() => (
        <>
          <ErrorMessage error={error} />
          <section className="grid gap-3">
            <h3 className="pds-card-title">{t('Columns')}</h3>
            <ul className="grid gap-2">
              {columns.map(({ id, version, name, done }, index) => (
                <NamedRow
                  key={id}
                  name={name}
                  label={t('Name of the {name} column', { name })}
                  removeLabel={t('Delete the {name} column', { name })}
                  busy={busy}
                  rename={(value) =>
                    void save('task_column_edit', { action: 'update', id, version, name: value })
                  }
                  remove={
                    done || open.length === 1
                      ? undefined
                      : () => void save('task_column_edit', { action: 'delete', id, version })
                  }
                >
                  <button
                    type="button"
                    className="pds-button pds-button-sm pds-icon-button"
                    aria-label={t('Move {name} earlier', { name })}
                    disabled={busy || index === 0}
                    onClick={() =>
                      void save('task_column_edit', {
                        action: 'update',
                        id,
                        version,
                        position: index - 1,
                      })
                    }
                  >
                    <ArrowUp aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="pds-button pds-button-sm pds-icon-button"
                    aria-label={t('Move {name} later', { name })}
                    disabled={busy || index === columns.length - 1}
                    onClick={() =>
                      void save('task_column_edit', {
                        action: 'update',
                        id,
                        version,
                        position: index + 1,
                      })
                    }
                  >
                    <ArrowDown aria-hidden="true" />
                  </button>
                </NamedRow>
              ))}
            </ul>
            <AddNamed
              label={t('New column')}
              busy={busy}
              add={(name) => save('task_column_edit', { action: 'add', name })}
            />
            <p className="pds-hint">
              {t(
                'Tasks in “{column}” count as done. If you delete a column, its tasks move to the first one.',
                { column: columns.find(({ done }) => done)?.name ?? '' },
              )}
            </p>
          </section>
          <section className="grid gap-3">
            <h3 className="pds-card-title">{t('Categories')}</h3>
            <ul className="grid gap-2">
              {categories.map(({ id, version, name, colour }) => (
                <NamedRow
                  key={id}
                  name={name}
                  label={t('Name of the {name} category', { name })}
                  removeLabel={t('Delete the {name} category', { name })}
                  busy={busy}
                  rename={(value) =>
                    void save('task_category_edit', { action: 'update', id, version, name: value })
                  }
                  remove={() => void save('task_category_edit', { action: 'delete', id, version })}
                >
                  <ColourSelect
                    className="deck-colour-choice"
                    aria-label={t('Colour of {name}', { name })}
                    value={colour}
                    disabled={busy}
                    onChange={(colour) =>
                      void save('task_category_edit', { action: 'update', id, version, colour })
                    }
                  />
                </NamedRow>
              ))}
            </ul>
            <AddNamed
              label={t('New category')}
              busy={busy}
              add={(name) => save('task_category_edit', { action: 'add', name })}
            />
          </section>
        </>
      )}
    </Dialog>
  )
}

function NamedRow({
  name,
  label,
  removeLabel,
  busy,
  rename,
  remove,
  children,
}: {
  name: string
  label: string
  removeLabel: string
  busy: boolean
  rename: (name: string) => void
  remove: (() => void) | undefined
  children: ReactNode
}) {
  const [text, setText] = useState(name)
  const [shown, setShown] = useState(name)
  if (shown !== name) {
    setShown(name)
    setText(name)
  }
  const changed = text.trim() !== '' && text.trim() !== name

  function submit(event: FormEvent) {
    event.preventDefault()
    if (changed) rename(text)
  }

  return (
    <li>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-1">
        <input
          className="pds-input deck-name-input"
          aria-label={label}
          maxLength={50}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {changed && (
          <button
            type="submit"
            className="pds-button pds-button-sm pds-button-primary"
            disabled={busy}
          >
            {t('Rename')}
          </button>
        )}
        {children}
        {remove && (
          <button
            type="button"
            className="pds-button pds-button-sm"
            aria-label={removeLabel}
            disabled={busy}
            onClick={remove}
          >
            {t('Delete')}
          </button>
        )}
      </form>
    </li>
  )
}

function AddNamed({
  label,
  busy,
  add,
}: {
  label: string
  busy: boolean
  add: (name: string) => Promise<boolean>
}) {
  const [name, setName] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    // Kept if it failed, and so is anything typed meanwhile.
    void add(name).then((added) => added && setName((now) => (now === name ? '' : now)))
  }

  return (
    <form onSubmit={submit} className="flex gap-2">
      <input
        className="pds-input"
        aria-label={label}
        placeholder={label}
        maxLength={50}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <button
        type="submit"
        className="pds-button pds-button-outline"
        disabled={busy || !name.trim()}
      >
        {t('Add')}
      </button>
    </form>
  )
}
