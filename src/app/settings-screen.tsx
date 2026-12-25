import {
  ArrowDown,
  ArrowUp,
  Bot,
  Database,
  Info,
  Mail,
  Palette as PaletteIcon,
  Settings2,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  isUnfinished,
  LANGUAGE_CODES,
  LANGUAGES,
  type LanguageSetting,
} from '../shared/language.js'
import { About } from './about.js'
import { ErrorMessage, useAction } from './action.js'
import { AgentEmail } from './agent-email.js'
import { runCommand, type Settings } from './api.js'
import { CHOICES, saveAppearance } from './appearance.js'
import { Connect } from './connect.js'
import { useDeck, type SettingsSection } from './deck.js'
import { ExportData } from './export-data.js'
import { Segments } from './filter-group.js'
import { t } from './language.js'
import { screens, settingsSections } from './modules.js'
import { PageHeader } from './page-header.js'
import { ThemeChooser } from './theme-dialog.js'

const LATEST_START = 12
const MAX_NAME = 40
const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const SECTIONS: SettingsSection[] = [
  { name: 'general', title: 'General', icon: Settings2, component: General },
  { name: 'look', title: 'Look and theme', icon: PaletteIcon, component: Look },
  { name: 'agents', title: 'Agents', icon: Bot, component: Connect },
  { name: 'email', title: 'Email your agent', icon: Mail, component: AgentEmail },
  ...settingsSections,
  { name: 'data', title: 'Your data', icon: Database, component: ExportData },
  { name: 'about', title: 'About', icon: Info, component: About },
]

export function SettingsScreen({ path }: { path: string }) {
  const { name: current, component: Section } =
    SECTIONS.find(({ name }) => name === path) ?? SECTIONS[0]!
  const list = useRef<HTMLUListElement>(null)
  // On a phone these are one row that scrolls, so bring the current one into it.
  useEffect(() => {
    const row = list.current
    const chosen = row?.querySelector<HTMLElement>('[aria-current]')
    if (!row || !chosen) return
    const from = chosen.getBoundingClientRect().left - row.getBoundingClientRect().left
    row.scrollLeft += from - (row.clientWidth - chosen.offsetWidth) / 2
  }, [current])
  return (
    <>
      <PageHeader title={t('Settings')} />
      <div className="deck-settings">
        <nav aria-label={t('Settings')}>
          <ul ref={list} className="deck-settings-nav">
            {SECTIONS.map(({ name, title, icon: Icon }) => (
              <li key={name}>
                <a
                  href={`#/settings/${name}`}
                  className="deck-nav-link"
                  aria-current={name === current ? 'page' : undefined}
                >
                  <span aria-hidden="true" className="pds-nav-icon">
                    <Icon />
                  </span>
                  {t(title)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="deck-settings-section">
          <Section />
        </div>
      </div>
    </>
  )
}

/** Saves each change as it is made, one after another, and shows it at once. */
function useSaved(settings: Settings) {
  const { refresh } = useDeck()
  const { error, run } = useAction()
  const [draft, setDraft] = useState<Partial<Settings>>({})
  const [saved, setSaved] = useState(false)
  const version = useRef(settings.version)
  version.current = Math.max(version.current, settings.version)
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const waiting = useRef(0)

  function save(values: Partial<Settings>) {
    setDraft((before) => ({ ...before, ...values }))
    setSaved(false)
    waiting.current++
    queue.current = queue.current.then(async () => {
      const done = await run(async () => {
        const input = { version: version.current, ...values }
        const result = await runCommand<{ settings: Settings }>('settings_update', input)
        version.current = result.settings.version
      })
      await refresh()
      // What the deck says now counts, whether or not this was saved.
      if (--waiting.current === 0) setDraft({})
      setSaved(done)
    })
  }
  const status = (
    <>
      <ErrorMessage error={error} />
      <p className="pds-hint" role="status">
        {saved && !error ? t('Saved') : ''}
      </p>
    </>
  )
  return { values: { ...settings, ...draft }, save, status }
}

/** A setting beside its name, or under it where there is no room. */
function Row({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string | undefined
  children: (ids: { id: string; 'aria-describedby': string | undefined }) => ReactNode
}) {
  const id = `setting-${label.toLowerCase().replaceAll(/\W+/g, '-')}`
  return (
    <div className="deck-setting">
      <div>
        <label htmlFor={id} className="pds-label">
          {label}
        </label>
        {hint && (
          <p id={`${id}-hint`} className="pds-hint">
            {hint}
          </p>
        )}
      </div>
      <div>{children({ id, 'aria-describedby': hint ? `${id}-hint` : undefined })}</div>
    </div>
  )
}

function General() {
  const { settings } = useDeck()
  return settings && <GeneralSettings settings={settings} />
}

function GeneralSettings({ settings }: { settings: Settings }) {
  const { values, save, status } = useSaved(settings)
  const [name, setName] = useState<string | null>(null)
  const zones = [...new Set([values.timeZone, deviceZone, ...Intl.supportedValuesOf('timeZone')])]
  function saveName() {
    const next = name?.trim()
    if (next && next !== settings.name) save({ name: next })
    setName(null)
  }

  return (
    <>
      <section className="pds-card pds-card-lg">
        <h2 className="pds-card-title">{t('General')}</h2>
        <Row label={t('Name of the deck')}>
          {(ids) => (
            <input
              {...ids}
              className="pds-input"
              maxLength={MAX_NAME}
              value={name ?? values.name}
              onChange={(event) => setName(event.target.value)}
              onBlur={saveName}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) saveName()
                if (event.key === 'Escape') setName(null)
              }}
            />
          )}
        </Row>
        <Row
          label={t('Language')}
          hint={
            isUnfinished(values.language)
              ? t('This language is not finished, so some of the page is in English.')
              : undefined
          }
        >
          {(ids) => (
            <select
              {...ids}
              className="pds-input"
              value={values.language}
              onChange={(event) => save({ language: event.target.value as LanguageSetting })}
            >
              <option value="system">{t('Same as the browser')}</option>
              {LANGUAGE_CODES.map((value) => (
                <option key={value} value={value} lang={value}>
                  {LANGUAGES[value].name}
                </option>
              ))}
            </select>
          )}
        </Row>
        <Row label={t('Time zone')}>
          {(ids) => (
            <select
              {...ids}
              className="pds-input"
              value={values.timeZone}
              onChange={(event) => save({ timeZone: event.target.value })}
            >
              {zones.sort().map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          )}
        </Row>
        <Row
          label={t('A new day starts at')}
          hint={t('Until then, anything you finish counts for the day before.')}
        >
          {(ids) => (
            <select
              {...ids}
              className="pds-input"
              value={values.dayStart}
              onChange={(event) => save({ dayStart: Number(event.target.value) })}
            >
              {Array.from({ length: LATEST_START + 1 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {hour === 0 ? t('Midnight') : `${String(hour).padStart(2, '0')}:00`}
                </option>
              ))}
            </select>
          )}
        </Row>
      </section>
      <Pages pages={values.pages} save={(pages) => save({ pages })} />
      {status}
    </>
  )
}

/** Which pages the side bar shows, and in what order. */
function Pages({
  pages,
  save,
}: {
  pages: Settings['pages']
  save: (pages: Settings['pages']) => void
}) {
  const title = (page: string) => {
    const screen = screens.find(({ name }) => name === page)
    return screen ? t(screen.title) : page
  }
  const move = (index: number, by: 1 | -1) => {
    const next = [...pages]
    next.splice(index + by, 0, ...next.splice(index, 1))
    save(next)
  }
  return (
    <section className="pds-card pds-card-lg" aria-labelledby="settings-pages">
      <h2 id="settings-pages" className="pds-card-title">
        {t('Pages in the side bar')}
      </h2>
      <p className="pds-hint">
        {t('On a phone, the first three are always in reach. Search opens any page.')}
      </p>
      <ul className="deck-page-choices">
        {pages.map(({ page, shown }, index) => (
          <li key={page}>
            <label>
              <input
                type="checkbox"
                className="deck-checkbox"
                checked={shown}
                onChange={() =>
                  save(
                    pages.map((other) => (other.page === page ? { page, shown: !shown } : other)),
                  )
                }
              />
              {title(page)}
            </label>
            <button
              type="button"
              className="pds-button pds-button-sm pds-icon-button"
              aria-label={t('Move {name} up', { name: title(page) })}
              // Not disabled, so that focus stays when a page reaches the end.
              aria-disabled={index === 0}
              onClick={() => index > 0 && move(index, -1)}
            >
              <ArrowUp aria-hidden="true" />
            </button>
            <button
              type="button"
              className="pds-button pds-button-sm pds-icon-button"
              aria-label={t('Move {name} down', { name: title(page) })}
              aria-disabled={index === pages.length - 1}
              onClick={() => index < pages.length - 1 && move(index, 1)}
            >
              <ArrowDown aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Look() {
  const { settings, refresh } = useDeck()
  const { error, run } = useAction()
  if (!settings) return null
  return (
    <section className="pds-card pds-card-lg grid gap-4">
      <h2 className="pds-card-title">{t('Look and theme')}</h2>
      <div className="grid justify-items-start gap-2">
        <span className="pds-label" aria-hidden="true">
          {t('Appearance')}
        </span>
        <Segments
          label={t('Appearance')}
          value={settings.appearance}
          onValueChange={(appearance) =>
            appearance !== settings.appearance &&
            void run(async () => {
              await saveAppearance(settings, appearance)
              await refresh()
            })
          }
          options={CHOICES.map(([value, label]) => ({ value, label: t(label) }))}
        />
        <ErrorMessage error={error} />
      </div>
      <div className="grid gap-2">
        <h3 className="pds-label">{t('Theme')}</h3>
        <ThemeChooser settings={settings} />
      </div>
    </section>
  )
}
