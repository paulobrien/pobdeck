import {
  ArrowDown,
  ArrowUp,
  Bot,
  Database,
  Info,
  MessageSquare,
  Palette as PaletteIcon,
  Settings2,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { arrangeDashboards, SWITCHES, type ModuleName, type PageName } from '../shared/pages.js'
import {
  isUnfinished,
  LANGUAGE_CODES,
  LANGUAGES,
  type LanguageSetting,
} from '../shared/language.js'
import { About } from './about.js'
import { ErrorMessage, useAction } from './action.js'
import { AgentMessages } from './agent-messages.js'
import { runCommand, type Settings } from './api.js'
import { CHOICES, saveAppearance } from './appearance.js'
import { Connect } from './connect.js'
import { useDeck, type SettingsSection } from './deck.js'
import { ExportData } from './export-data.js'
import { Segments } from './filter-group.js'
import { t } from './language.js'
import { moduleTitle, settingsSections } from './modules.js'
import { PageHeader } from './page-header.js'
import { ThemeChooser } from './theme-dialog.js'

const LATEST_START = 12
const MAX_NAME = 40
const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const sections = (): SettingsSection[] => [
  { name: 'general', title: 'General', icon: Settings2, component: General },
  { name: 'look', title: 'Look and theme', icon: PaletteIcon, component: Look },
  { name: 'agents', title: 'Agents', icon: Bot, component: Connect },
  {
    name: 'messages',
    title: 'Messages to your agent',
    icon: MessageSquare,
    component: AgentMessages,
  },
  ...settingsSections(),
  { name: 'data', title: 'Your data', icon: Database, component: ExportData },
  { name: 'about', title: 'About', icon: Info, component: About },
]

export function SettingsScreen({ path }: { path: string }) {
  const all = sections()
  const { name: current, component: Section } = all.find(({ name }) => name === path) ?? all[0]!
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
            {all.map(({ name, title, icon: Icon }) => (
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
      <Dashboards order={values.dashboardOrder} save={save} />
      <Modules values={values} save={save} />
      {status}
    </>
  )
}

/** Moves the item at `index` by one place. */
function moved<Item>(items: readonly Item[], index: number, by: 1 | -1): Item[] {
  const next = [...items]
  next.splice(index + by, 0, ...next.splice(index, 1))
  return next
}

function MoveButtons({
  name,
  index,
  count,
  move,
}: {
  name: string
  index: number
  count: number
  move: (by: 1 | -1) => void
}) {
  return (
    <>
      <button
        type="button"
        className="pds-button pds-button-sm pds-icon-button"
        aria-label={t('Move {name} up', { name })}
        // Not disabled, so that focus stays when something reaches the end.
        aria-disabled={index === 0}
        onClick={() => index > 0 && move(-1)}
      >
        <ArrowUp aria-hidden="true" />
      </button>
      <button
        type="button"
        className="pds-button pds-button-sm pds-icon-button"
        aria-label={t('Move {name} down', { name })}
        aria-disabled={index === count - 1}
        onClick={() => index < count - 1 && move(1)}
      >
        <ArrowDown aria-hidden="true" />
      </button>
    </>
  )
}

/** The order of the dashboards in the side bar. */
function Dashboards({
  order,
  save,
}: {
  order: Settings['dashboardOrder']
  save: (values: Partial<Settings>) => void
}) {
  const dashboards = arrangeDashboards(useDeck().dashboards, order)
  if (dashboards.length < 2) return null
  return (
    <section className="pds-card pds-card-lg" aria-labelledby="settings-dashboards">
      <h2 id="settings-dashboards" className="pds-card-title">
        {t('Dashboards')}
      </h2>
      <p className="pds-hint">
        {t('The first one opens with the deck, and is always in reach on a phone.')}
      </p>
      <ul className="deck-page-choices">
        {dashboards.map(({ id, name }, index) => (
          <li key={id}>
            <span>{name}</span>
            <MoveButtons
              name={name}
              index={index}
              count={dashboards.length}
              move={(by) =>
                save({ dashboardOrder: moved(dashboards, index, by).map((moving) => moving.id) })
              }
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Which modules are on, and the order of their pages in the side bar. */
function Modules({
  values: { pages, modulesOff },
  save,
}: {
  values: Settings
  save: (values: Partial<Settings>) => void
}) {
  const show = (page: PageName) =>
    pages.map((other) => (other.page === page ? { page, shown: true } : other))
  function turn(name: ModuleName, on: boolean) {
    const next = on ? modulesOff.filter((other) => other !== name) : [...modulesOff, name]
    const page = pages.find((other) => other.page === name)
    // One that comes back is wanted in the side bar too.
    save({ modulesOff: next, ...(on && page && !page.shown && { pages: show(page.page) }) })
  }
  const Switch = ({ name }: { name: ModuleName }) => (
    <label>
      <input
        type="checkbox"
        className="deck-checkbox"
        checked={!modulesOff.includes(name)}
        onChange={(event) => turn(name, event.target.checked)}
      />
      {moduleTitle(name)}
    </label>
  )
  return (
    <section className="pds-card pds-card-lg" aria-labelledby="settings-modules">
      <h2 id="settings-modules" className="pds-card-title">
        {t('Modules')}
      </h2>
      <p className="pds-hint">
        {t(
          'Turn off what you do not use. It leaves the side bar, Search and the choice of widgets, and agents lose its tools. What you had there is kept.',
        )}
      </p>
      <p className="pds-hint">
        {t('The order is that of the side bar. On a phone, the first three are always in reach.')}
      </p>
      <ul className="deck-page-choices">
        {pages.map(({ page, shown }, index) => (
          <li key={page}>
            {Switch({ name: page })}
            {!shown && !modulesOff.includes(page) && (
              <button
                type="button"
                className="pds-button pds-button-sm"
                onClick={() => save({ pages: show(page) })}
              >
                {t('Show in the side bar')}
              </button>
            )}
            <MoveButtons
              name={moduleTitle(page)}
              index={index}
              count={pages.length}
              move={(by) => save({ pages: moved(pages, index, by) })}
            />
          </li>
        ))}
        {SWITCHES.filter((name) => !pages.some(({ page }) => page === name)).map((name) => (
          <li key={name}>{Switch({ name })}</li>
        ))}
      </ul>
      <p className="pds-hint">
        {t('After turning one on, agents may need to reload the deck’s tools.')}
      </p>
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
