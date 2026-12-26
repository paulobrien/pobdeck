import { t, type Message } from '../../app/language.js'
import { ChevronLeft, Ellipsis, Maximize2, Minimize2, PanelRight, Presentation } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { Comments } from '../../app/comments.js'
import { useCommand, useDeck } from '../../app/deck.js'
import type { RichTextHandle } from '../../app/editor/rich-text.js'
import { Dialog } from '../../app/dialog.js'
import { Field } from '../../app/fields.js'
import { describe, formatTime } from '../../app/format.js'
import { Menu } from '../../app/menu.js'
import { addPicture, settingEditors } from '../../app/modules.js'
import { PageIconInput } from '../../app/page-icon.js'
import { addRecent } from '../../app/recent.js'
import { useRemembered } from '../../app/remembered.js'
import { useIsPhone, useMedia } from '../../app/window.js'
import { saveFile } from '../../app/save-file.js'
import { readMarkdown, TOO_NESTED } from '../../shared/markdown-tree.js'
import { withoutMarks } from '../../shared/markdown.js'
import { dayOf } from './daily.js'
import { DayBar, NoDay, TemplateHint } from './day.js'
import { fileName, writeFile } from './files.js'
import { openDisplay } from './note-display.js'
import { NoteEditor, SaveStatus } from './note-editor.js'
import { NoteHistory } from './note-history.js'
import { addressOf, pagesAround, type Note, type Page, type Tag, type Template } from './notes.js'
import { ParentPicker } from './parent-picker.js'
import type { NoteSession } from './saving.js'
import { useSession, useSessionState } from './session.js'
import { openNew, PageLink } from './sidebar.js'
import { NoteTags, useOrganise } from './tags-input.js'

/** Whether the note has the window to itself. */
interface Full {
  on: boolean
  set: (on: boolean) => void
}

/** A note on its own page, open to be written in. */
export function NotePage({
  id,
  pages,
  tags,
  full,
}: {
  id: string
  pages: Page[]
  tags: Tag[]
  full: Full
}) {
  const { data, error, code } = useCommand<{ notes: Note[] }>('notes_list', { id })
  const note = data?.notes[0]
  const session = useSession(id, note)
  useEffect(() => {
    if (code === 'not_found') session?.lose()
  }, [session, code])

  if (session) {
    return <OpenNote session={session} note={note} pages={pages} tags={tags} full={full} />
  }
  const day = dayOf(id)
  if (code === 'not_found' && day) {
    return (
      <div className="deck-note">
        <BackButton />
        <NoDay day={day} pages={pages} />
      </div>
    )
  }
  if (code === 'not_found') {
    return (
      <div className="deck-note">
        <BackButton />
        <p>{t('This note is not on the deck. It may be in the trash, under History.')}</p>
      </div>
    )
  }
  return (
    <div className="deck-note">
      <ErrorMessage error={error} />
    </div>
  )
}

const TEMPLATE_CHOICES: [Template, Message][] = [
  ['template', 'Use as a template'],
  ['daily', 'Use for daily notes'],
  ['none', 'Stop using as a template'],
]

export const BackButton = () => (
  <a href="#/notes" className="pds-button pds-button-sm deck-back">
    <ChevronLeft aria-hidden="true" />
    {t('Notes')}
  </a>
)

function OpenNote({
  session,
  note,
  pages,
  tags,
  full,
}: {
  session: NoteSession
  note: Note | undefined
  pages: Page[]
  tags: Tag[]
  full: Full
}) {
  const { id } = session
  const { refresh } = useDeck()
  const { saved, mine } = useSessionState(session)
  const [isNew] = useState(saved === null)
  const phone = useIsPhone()
  const roomy = useMedia('(min-width: 112rem)')
  /** On a phone they cover the note, so they are only there when asked for. */
  const [sheet, setSheet] = useState(false)
  const [tools, setTools] = useState<HTMLElement | null>(null)
  const [details, setDetails] = useRemembered('notes-details', roomy)
  const [history, setHistory] = useState(false)
  const text = useRef<RichTextHandle>(null)
  const { error, run } = useAction()
  const { error: failed, organise } = useOrganise()
  const isSaved = saved !== null
  const name = mine.title || withoutMarks(mine.text).split('\n')[0]!
  useEffect(() => {
    if (isSaved) addRecent({ type: 'note', id, title: name })
  }, [isSaved, id, name])
  const day = dayOf(id)
  const around = pagesAround(pages, id)
  const inside = pages.filter(({ parent }) => parent === id)

  const remove = () =>
    run(async () => {
      await session.save()
      if (session.getState().saved) {
        await runCommand('notes_organise', { action: 'delete', notes: [id] })
      }
      // Only now, because if that failed then the words are still wanted.
      session.discard()
      window.location.hash = note?.parent ? addressOf(note.parent) : '#/notes'
      await refresh()
    })
  const beside = pages.filter(
    ({ parent, archived }) => parent === (note?.parent ?? null) && !archived,
  )
  const place = beside.findIndex((page) => page.id === id)
  /** Swaps places with the note above or below, as dragging in the list does. */
  const move = (by: -1 | 1) =>
    void organise([id], { before: beside[by < 0 ? place - 1 : place + 2]?.id ?? null })
  const download = () =>
    saveFile(fileName(name), new Blob([writeFile(mine)], { type: 'text/markdown' }))

  const about = (
    <Details
      session={session}
      note={note}
      pages={pages}
      onHeading={(index) => {
        setSheet(false)
        text.current?.goToHeading(index)
      }}
      onError={run}
    >
      {note && (
        <p className="pds-hint break-words">
          {note.version > 1
            ? t('Changed by {name}', { name: describe(note.updatedBy) })
            : describe(note.updatedBy)}{' '}
          · {formatTime(note.updatedAt)}
        </p>
      )}
      {saved && (
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline justify-self-start"
          onClick={() => setHistory(true)}
        >
          {t('History of this note')}
        </button>
      )}
    </Details>
  )

  return (
    <>
      <header className="deck-note-bar">
        <BackButton />
        {!phone && <div ref={setTools} className="deck-note-tools" />}
        <div className="deck-note-actions">
          <SaveStatus session={session} />
          {!phone && saved && (
            <button
              type="button"
              className="pds-button pds-button-sm pds-icon-button"
              aria-label={t('Display mode')}
              title={t('Display mode')}
              onClick={() => openDisplay(id)}
            >
              <Presentation aria-hidden="true" />
            </button>
          )}
          {!phone && (
            <button
              type="button"
              className="pds-button pds-button-sm pds-icon-button deck-toggle"
              aria-label={t('Fill the window')}
              title={t(full.on ? 'Show the lists' : 'Fill the window')}
              aria-pressed={full.on}
              onClick={() => full.set(!full.on)}
            >
              {full.on ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
            </button>
          )}
          {saved && (
            <Menu
              label={t('More for this note')}
              className="pds-button pds-button-sm pds-icon-button"
              items={[
                ...(phone ? [{ label: t('Display mode'), run: () => openDisplay(id) }] : []),
                { label: t('Add a note inside'), run: () => openNew({ parent: id }) },
                {
                  label: t(note?.favourite ? 'Take out of favourites' : 'Add to favourites'),
                  run: () => void organise([id], { favourite: !note?.favourite }),
                },
                ...(place > 0 ? [{ label: t('Move up'), run: () => move(-1) }] : []),
                ...(place >= 0 && place < beside.length - 1
                  ? [{ label: t('Move down'), run: () => move(1) }]
                  : []),
                {
                  label: t(note?.archived ? 'Take out of archive' : 'Archive'),
                  run: () => void organise([id], { archived: !note?.archived }),
                },
                ...(day
                  ? []
                  : TEMPLATE_CHOICES.filter(([kind]) => kind !== (note?.template ?? 'none')).map(
                      ([template, label]) => ({
                        label: t(label),
                        run: () => void organise([id], { template }),
                      }),
                    )),
                { label: t('History'), run: () => setHistory(true) },
                { label: t('Save as a file'), run: download },
                {
                  label: t(inside.length > 0 ? 'Delete with the notes inside' : 'Delete'),
                  destructive: true,
                  run: () => void remove(),
                },
              ]}
            >
              <Ellipsis aria-hidden="true" />
            </Menu>
          )}
          <button
            type="button"
            className="pds-button pds-button-sm pds-icon-button deck-toggle"
            aria-label={t('Details')}
            title={t('Details')}
            {...(phone
              ? { 'aria-haspopup': 'dialog', onClick: () => setSheet(true) }
              : { 'aria-pressed': details, onClick: () => setDetails(!details) })}
          >
            <PanelRight aria-hidden="true" />
          </button>
        </div>
      </header>
      <article className="deck-note">
        {around.length > 0 && (
          <nav aria-label={t('Where this note is')}>
            <ol className="deck-trail">
              {around.map((page) => (
                <li key={page.id}>
                  <a className="deck-link" href={addressOf(page.id)}>
                    {page.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <ErrorMessage error={error ?? failed} />
        {day && <DayBar day={day} />}
        {note && note.template !== 'none' && <TemplateHint note={note} />}
        {note?.archived && (
          <p className="pds-hint">
            {t('In the archive.')}{' '}
            <button
              type="button"
              className="deck-link"
              onClick={() => void organise([id], { archived: false })}
            >
              {t('Take it out')}
            </button>
          </p>
        )}
        <NoteEditor
          session={session}
          by={note?.updatedBy}
          autoFocus={isNew}
          handle={text}
          tools={phone ? undefined : tools}
        >
          <NoteTags session={session} tags={note?.tags ?? []} all={tags} />
        </NoteEditor>
        {inside.length > 0 && (
          <section className="grid gap-1">
            <h2 className="deck-notes-section">{t('Inside this note')}</h2>
            <ul className="grid gap-1">
              {inside.map((page) => (
                <li key={page.id}>
                  <PageLink page={page} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {saved && <Comments type="note" id={id} />}
      </article>
      {details && !phone && (
        <aside className="deck-note-details" aria-label={t('Details')}>
          {about}
        </aside>
      )}
      {phone && sheet && (
        <Dialog title={t('Details')} size="sheet" onClose={() => setSheet(false)}>
          {() => <div className="deck-note-details">{about}</div>}
        </Dialog>
      )}
      {history && (
        <NoteHistory
          id={id}
          onBringBack={async (content) => {
            await session.bringBack(content)
            await refresh()
          }}
          onClose={() => setHistory(false)}
        />
      )}
    </>
  )
}

function Details({
  session,
  note,
  pages,
  onHeading,
  onError: run,
  children,
}: {
  session: NoteSession
  note: Note | undefined
  pages: Page[]
  onHeading: (index: number) => void
  onError: (action: () => Promise<unknown>) => Promise<unknown>
  children: React.ReactNode
}) {
  const { refresh } = useDeck()
  const { mine, saved } = useSessionState(session)
  const { id } = session
  const Cover = addPicture() && settingEditors.image
  const headings = headingsOf(mine.text)

  return (
    <>
      {headings.length > 0 && (
        <section className="grid gap-1">
          <h2 className="deck-notes-section">{t('Headings')}</h2>
          <ol className="grid">
            {headings.map(({ words, level }, index) => (
              <li key={index} data-depth={Math.max(0, level - 2)}>
                <button type="button" className="deck-page-link" onClick={() => onHeading(index)}>
                  <span>{words}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {saved && <LinksHere id={id} pages={pages} />}
      <section className="grid gap-3">
        <h2 className="deck-notes-section">{t('About')}</h2>
        <Field label={t('Icon')}>
          {(field) => (
            <PageIconInput
              id={field}
              value={mine.icon}
              onChange={(icon) => session.change({ icon })}
            />
          )}
        </Field>
        {note && (
          <Field label={t('Inside')}>
            {(field) => (
              <ParentPicker
                id={field}
                children={[id]}
                value={note.parent}
                onChange={(parent) =>
                  void run(async () => {
                    await session.save()
                    const { version } = session.getState().saved!
                    await runCommand('notes_update', { id, version, parent })
                    await refresh()
                  })
                }
              />
            )}
          </Field>
        )}
        {Cover && (
          <Field label={t('Cover')}>
            {(field) => (
              <Cover
                id={field}
                value={mine.cover ?? ''}
                onChange={(cover) => session.change({ cover: cover || null })}
                required={false}
              />
            )}
          </Field>
        )}
        {children}
      </section>
    </>
  )
}

function headingsOf(markdown: string) {
  if (TOO_NESTED.test(markdown)) return []
  return readMarkdown(markdown).children.flatMap((node) =>
    node.type === 'heading'
      ? [
          {
            level: node.depth,
            words: withoutMarks(
              markdown.slice(node.position!.start.offset, node.position!.end.offset),
            ),
          },
        ]
      : [],
  )
}

function LinksHere({ id, pages }: { id: string; pages: Page[] }) {
  const { data } = useCommand<{ results: { type: string; id: string }[] }>('search', {
    query: addressOf(id),
    limit: 20,
  })
  const mentions = pages.filter((page) =>
    data?.results.some(
      (result) => result.type === 'note' && result.id === page.id && page.id !== id,
    ),
  )
  if (mentions.length === 0) return null
  return (
    <section className="grid gap-1">
      <h2 className="deck-notes-section">{t('Notes that link here')}</h2>
      <ul className="grid gap-1">
        {mentions.map((page) => (
          <li key={page.id}>
            <PageLink page={page} />
          </li>
        ))}
      </ul>
    </section>
  )
}
