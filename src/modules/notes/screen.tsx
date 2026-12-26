import { FolderTree, PanelLeft } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ErrorMessage } from '../../app/action.js'
import { Dialog } from '../../app/dialog.js'
import { ColourLabel } from '../../app/fields.js'
import { t } from '../../app/language.js'
import { PageHeader } from '../../app/page-header.js'
import { useRemembered } from '../../app/remembered.js'
import { useHash, useIsPhone, useMedia } from '../../app/window.js'
import { SHARE_PATH } from '../../shared/share.js'
import { NoteDisplay } from './note-display.js'
import { NoteList, type Mode } from './note-list.js'
import { NotePage } from './note-page.js'
import { displayOf, isView, usePages, viewOf, type Page, type Tag } from './notes.js'
import { SharedNote } from './shared-note.js'
import { NewNote, Sidebar } from './sidebar.js'

/**
 * Where there is room: the places to look, a list of the notes in one, and a note. A phone shows
 * the list or a note.
 */
export function NotesScreen({ path }: { path: string }) {
  const { data, error } = usePages()
  const display = `#${useHash()}` === displayOf(path)
  const phone = useIsPhone()
  const roomy = useMedia('(min-width: 80rem)')
  const [hidden, setHidden] = useRemembered('notes-sidebar-hidden', false)
  const [mode, setMode] = useRemembered<Mode>('notes-mode', 'list')
  const [full, setFull] = useState(false)
  const [browsing, setBrowsing] = useState(false)
  // The list stays as it was while its notes are opened.
  const [view, setView] = useState(isView(path) ? path : '')
  if (isView(path) && path !== view) setView(path)
  useEffect(() => setBrowsing(false), [path])

  // Until a note is chosen, the first in the list is open. It then stays, as the order changes.
  const [first, setFirst] = useState<{ view: string; id: string } | null>(null)
  const pages = data?.pages
  const onNotes = useCallback(
    (ids: string[]) =>
      setFirst((last) => {
        const kept = last?.view === view && pages?.some(({ id }) => id === last.id)
        return kept ? last : ids[0] ? { view, id: ids[0] } : null
      }),
    [view, pages],
  )

  // What was chosen here is kept, for when it closes.
  if (!isView(path) && display) return <NoteDisplay key={path} id={path} />
  if (!data) return <ErrorMessage error={error} />
  const { tags } = data
  const beside = !phone && mode === 'list'
  const chosen = isView(path) ? null : path
  const shown = chosen ?? (beside && first?.view === view ? first.id : null)
  const alone = full && shown !== null && !phone
  const hasList = !alone && (beside || chosen === null)
  const hasNav = !alone && roomy && !hidden

  const sidebar = (
    <Sidebar
      pages={data.pages}
      tags={tags}
      current={chosen ?? ''}
      view={hasList || browsing ? view : null}
    />
  )
  const browse = !phone && (
    <button
      type="button"
      className="pds-button pds-icon-button deck-toggle"
      aria-label={t('Tags and folders')}
      title={t('Tags and folders')}
      {...(roomy
        ? { 'aria-pressed': !hidden, onClick: () => setHidden(!hidden) }
        : { onClick: () => setBrowsing(true) })}
    >
      <PanelLeft aria-hidden="true" />
    </button>
  )
  return (
    <>
      {phone && chosen === null && (
        <PageHeader title={t('Notes')}>
          <button
            type="button"
            className="pds-button pds-icon-button"
            aria-label={t('Tags and folders')}
            onClick={() => setBrowsing(true)}
          >
            <FolderTree aria-hidden="true" />
          </button>
        </PageHeader>
      )}
      {!hasNav && !(phone && chosen === null) && <h1 className="sr-only">{t('Notes')}</h1>}
      <ErrorMessage error={error} />
      <div
        className="deck-notes"
        data-open={chosen !== null || undefined}
        data-nav={hasNav || undefined}
        data-list={(hasList && beside) || undefined}
        data-full={alone || undefined}
      >
        {hasNav && (
          <div className="deck-notes-side">
            <header>
              <h1 className="pds-card-title">{t('Notes')}</h1>
              <NewNote tags={tags} view={view} />
            </header>
            {sidebar}
          </div>
        )}
        {phone && chosen === null && <TagRow pages={data.pages} tags={tags} view={view} />}
        {hasList && (
          <NoteList
            key={view}
            view={view}
            tags={tags}
            current={shown}
            mode={mode}
            onMode={setMode}
            onNotes={onNotes}
            before={browse}
            after={!hasNav && <NewNote tags={tags} view={view} />}
          />
        )}
        {shown !== null ? (
          <div className="deck-note-pane">
            {path.startsWith(SHARE_PATH) ? (
              <SharedNote key={path} path={path} />
            ) : (
              <NotePage
                key={shown}
                id={shown}
                pages={data.pages}
                tags={tags}
                full={{ on: alone, set: setFull }}
              />
            )}
          </div>
        ) : (
          beside && (
            <div className="deck-note-pane">
              <p className="deck-note pds-hint">
                {t('Choose a note from the list, or start one.')}
              </p>
            </div>
          )
        )}
      </div>
      {browsing && (
        <Dialog title={t('Notes')} size={phone ? 'sheet' : 'md'} onClose={() => setBrowsing(false)}>
          {() => sidebar}
        </Dialog>
      )}
    </>
  )
}

/** On a phone, the lists of notes to go to. */
function TagRow({ pages, tags, view }: { pages: Page[]; tags: Tag[]; view: string }) {
  const link = (to: string, address: string, label: ReactNode) => (
    <li key={to}>
      <a
        href={address}
        className="pds-button pds-button-sm pds-filter"
        aria-current={view === to ? 'page' : undefined}
      >
        {label}
      </a>
    </li>
  )
  return (
    <nav aria-label={t('Lists of notes')} className="deck-notes-row">
      <ul>
        {link('', '#/notes', t('All'))}
        {pages.some(({ favourite, archived }) => favourite && !archived) &&
          link('favourites', viewOf('favourites'), t('Favourites'))}
        {tags
          .filter(({ parent }) => parent === null)
          .map(({ id, name, colour }) =>
            link(
              `tag:${id}`,
              viewOf(`tag:${id}`),
              <ColourLabel colour={colour}>{name}</ColourLabel>,
            ),
          )}
      </ul>
    </nav>
  )
}
