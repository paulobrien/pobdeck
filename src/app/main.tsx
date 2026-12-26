import {
  History,
  LayoutDashboard,
  Palette as PaletteIcon,
  Settings2,
  Trash2,
  Zap,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { todayIn } from '../shared/dates.js'
import { ErrorMessage } from './action.js'
import {
  runCommand,
  SignedOutError,
  type DashboardData,
  type Settings,
  type Theme,
  type WaitingComment,
} from './api.js'
import { applyLook, CHOICES, saveAppearance } from './appearance.js'
import { applyLanguage } from './apply-language.js'
import { Boundary } from './boundary.js'
import { isOwn, isQuiet, onAsked } from './changes.js'
import { NameDialog } from './dashboard-dialogs.js'
import { DashboardPage } from './dashboard-page.js'
import { DeckContext } from './deck.js'
import { Empty } from './empty.js'
import { HistoryScreen } from './history-screen.js'
import { fillNewDeck } from './examples.js'
import { Icon } from './icons.js'
import { t, type Message } from './language.js'
import { isModuleOff, moduleTitle, resultTypes, screens, setModulesOff } from './modules.js'
import { mount } from './mount.js'
import { BottomBar, SideBar } from './navigation.js'
import { NewVersion } from './new-version.js'
import { paceAfter, TICK_MS } from './pace.js'
import { PageHeader } from './page-header.js'
import { Palette, type Destination, type Result } from './palette.js'
import { SettingsScreen } from './settings-screen.js'
import { ThemeDialog } from './theme-dialog.js'
import { AddWidgetDialog } from './widget-dialogs.js'
import { useHash, useIsPhone, onUse } from './window.js'

/** Pages that are not a module's. */
const CORE_SCREENS: {
  name: string
  title: Message
  component: ComponentType<{ path: string }>
  fills?: boolean
}[] = [
  { name: 'history', title: 'History', component: HistoryScreen },
  { name: 'settings', title: 'Settings', component: SettingsScreen },
]
const allScreens = [...screens, ...CORE_SCREENS]

const NONE: DashboardData[] = []
const NONE_WAITING: WaitingComment[] = []

interface Overview {
  examples: 'waiting' | 'here' | 'none'
  dashboards: DashboardData[]
  waitingComments: WaitingComment[]
  settings: Settings
  theme: Theme
}

/** In place of the page of a module that is off, for old links and bookmarks. */
function TurnedOff({ name }: { name: string }) {
  return (
    <>
      <PageHeader title={moduleTitle(name)} />
      <Empty title={t('{module} is turned off.', { module: moduleTitle(name) })}>
        {t('What you had there is kept.')}{' '}
        <a href="#/settings/general" className="deck-link">
          {t('Turn it on in Settings')}
        </a>
      </Empty>
    </>
  )
}

function App() {
  const [deck, setDeck] = useState<Overview | null>(null)
  const [revision, setRevision] = useState(0)
  const [today, setToday] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [signedOut, setSignedOut] = useState(false)
  const [editing, setEditing] = useState(false)
  const [open, setOpen] = useState<'add' | 'dashboard' | 'theme' | 'palette' | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const settings = useRef<Settings | null>(null)
  /** The newest changes when the deck was last read. Null before the first time. */
  const seen = useRef<Set<string> | null>(null)
  /** Something typed here has been saved since. */
  const behind = useRef(false)
  const loading = useRef<Promise<void>>(Promise.resolve())
  const waiting = useRef(0)
  const failed = useRef(false)
  /** When somebody last used the page, or something on the deck changed. */
  const busyAt = useRef(Date.now())
  const askedAt = useRef(0)

  const load = useCallback(async () => {
    askedAt.current = Date.now()
    try {
      // Every change is logged, so if there are no new entries then nothing has changed.
      const { ids } = await runCommand<{ ids: string[] }>('activity_newest')
      const fresh = ids.filter((id) => !seen.current?.has(id))
      if (fresh.some(isOwn)) behind.current = true
      if (!seen.current || !fresh.every(isOwn) || (behind.current && isQuiet())) {
        let overview = await runCommand<Overview>('deck_overview')
        if (overview.examples === 'waiting') {
          await applyLanguage(overview.settings.language)
          if (await fillNewDeck()) overview = await runCommand<Overview>('deck_overview')
        }
        // More often follows, such as while an agent builds a dashboard.
        busyAt.current = Date.now()
        seen.current = new Set(ids)
        behind.current = false
        settings.current = overview.settings
        applyLook({ appearance: overview.settings.appearance, theme: overview.theme })
        await applyLanguage(overview.settings.language)
        setModulesOff(overview.settings.modulesOff)
        setDeck(overview)
        setRevision((value) => value + 1)
      } else if (failed.current) {
        // What each part of the page asked for meanwhile failed too.
        setRevision((value) => value + 1)
      }
      failed.current = false
      // A new day changes what is due, though nobody has changed anything.
      if (settings.current) setToday(todayIn(settings.current, new Date()))
      setLoadError(null)
      setSignedOut(false)
    } catch (error) {
      failed.current = true
      setSignedOut(error instanceof SignedOutError)
      setLoadError((error as Error).message)
    }
  }, [])

  // One load at a time, so an older answer cannot replace a newer one.
  const refresh = useCallback(() => {
    waiting.current++
    loading.current = loading.current.then(load).finally(() => waiting.current--)
    return loading.current
  }, [load])

  useEffect(() => {
    void refresh()
    const stopListening = onAsked(() => void refresh())
    const refreshIfShown = () => {
      if (!document.hidden && waiting.current === 0) void refresh()
    }
    const refreshIfDue = () => {
      const now = Date.now()
      // Timers are not exact, so one that is due in a moment counts as due.
      const due = askedAt.current + paceAfter(now - busyAt.current) - TICK_MS / 2
      if (now >= due) refreshIfShown()
    }
    const stopWatching = onUse(() => (busyAt.current = Date.now()))
    const timer = setInterval(refreshIfDue, TICK_MS)
    // An installed app is often opened from the background, so do not wait for the timer.
    document.addEventListener('visibilitychange', refreshIfShown)
    return () => {
      stopListening()
      stopWatching()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfShown)
    }
  }, [refresh])

  const saved = deck?.settings ?? null
  const dashboards = deck?.dashboards ?? NONE
  const waitingComments = deck?.waitingComments ?? NONE_WAITING
  const context = useMemo(
    () => ({
      revision,
      today,
      refresh,
      settings: saved,
      dashboards,
      waitingComments,
      search: () => setOpen('palette'),
    }),
    [revision, today, refresh, saved, dashboards, waitingComments],
  )
  const close = () => setOpen(null)
  const targetShown = useCallback(() => setTarget(null), [])

  const loaded = deck !== null
  useEffect(() => {
    if (!loaded) return
    const handle = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.ctrlKey || event.metaKey)) return
      if (event.altKey || event.shiftKey) return
      event.preventDefault()
      if (!document.querySelector('dialog[open]')) setOpen('palette')
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [loaded])
  const hash = useHash()
  const phone = useIsPhone()
  const [, screenName, path = ''] = hash.split('/')
  const screen = allScreens.find(({ name }) => name === screenName)
  const Screen = screen?.component
  const dashboard = screen
    ? undefined
    : (deck?.dashboards.find(({ id }) => id === hash) ?? deck?.dashboards[0])

  const current = screen?.name ?? dashboard?.id ?? ''
  // Each place starts at its top, unless something further down was asked for.
  const arrived = useRef(current)
  useEffect(() => {
    if (arrived.current !== '' && arrived.current !== current && target === null)
      window.scrollTo(0, 0)
    arrived.current = current
  }, [current, target])

  const name = deck?.settings.name
  const place = screen ? t(screen.title) : dashboard?.name
  useEffect(() => {
    if (name) document.title = place ? `${place} · ${name}` : name
  }, [name, place])

  function openResult(found: Result) {
    if (found.type === 'dashboard') window.location.hash = found.id
    else if (found.type === 'theme') window.location.hash = '/settings/look'
    else if (resultTypes[found.type]?.address) {
      window.location.hash = resultTypes[found.type]!.address!(found.id)
    } else if (found.type === 'widget') {
      const home = deck?.dashboards.find(({ widgets }) => widgets.some(({ id }) => id === found.id))
      if (!home) return
      window.location.hash = home.id
      setTarget(found.id)
    } else setResult(found)
  }

  const page = (label: string, address: string, icon: ReactNode): Destination => ({
    label,
    icon,
    id: address,
    kind: 'Page',
    go: () => (window.location.hash = address),
  })
  const action = (label: string, go: () => void, icon: ReactNode = <Zap />): Destination => ({
    icon,
    id: label,
    label,
    kind: 'Action',
    go,
  })
  const destinations = (deck: Overview): Destination[] => [
    ...deck.dashboards.map(({ id, name, icon }) =>
      page(name, id, icon ? <Icon name={icon} /> : <LayoutDashboard />),
    ),
    ...screens
      .filter(({ name }) => !isModuleOff(name))
      .map(({ name, title, icon: Drawing }) => page(t(title), `/${name}`, <Drawing />)),
    ...(dashboard
      ? [
          action(t('Add widget'), () => setOpen('add')),
          action(t(editing ? 'Finish editing dashboard' : 'Edit dashboard'), () =>
            setEditing(!editing),
          ),
        ]
      : []),
    action(t('Add dashboard'), () => setOpen('dashboard')),
    page(t('History'), '/history', <History />),
    page(t('Trash'), '/history/trash', <Trash2 />),
    page(t('Settings'), '/settings', <Settings2 />),
    page(t('Theme'), '/settings/look', <PaletteIcon />),
    ...CHOICES.filter(([value]) => value !== deck.settings.appearance).map(([value, label]) =>
      action(t('Appearance: {choice}', { choice: t(label) }), () => {
        saveAppearance(deck.settings, value).then(refresh, (failure: Error) =>
          setLoadError(failure.message),
        )
      }),
    ),
  ]
  const ResultDialog = result && resultTypes[result.type]?.dialog

  const content = useRef<HTMLElement>(null)
  const navigation = deck && {
    dashboards: deck.dashboards,
    settings: deck.settings,
    current,
  }

  return (
    <DeckContext value={context}>
      <button type="button" className="deck-skip" onClick={() => content.current?.focus()}>
        {t('Skip to the page')}
      </button>
      <div className="deck-shell">
        {navigation && !phone && (
          <SideBar
            {...navigation}
            tight={screen?.fills === true}
            onSearch={() => setOpen('palette')}
          />
        )}
        <main ref={content} tabIndex={-1} className="deck-app" data-fills={screen?.fills}>
          <ErrorMessage error={loadError} />
          {signedOut && (
            // An installed app has no reload button, and loading the page is what leads to sign-in.
            <button
              type="button"
              className="pds-button pds-button-primary justify-self-start"
              onClick={() => window.location.reload()}
            >
              {t('Sign in')}
            </button>
          )}
          {deck && Screen && (
            <Boundary key={screen?.name}>
              {isModuleOff(screen?.name) ? (
                <TurnedOff name={screen!.name} />
              ) : (
                <Screen path={path} />
              )}
            </Boundary>
          )}
          {deck && dashboard && (
            <DashboardPage
              dashboard={dashboard}
              dashboards={deck.dashboards}
              hasExamples={deck.examples === 'here'}
              editing={editing}
              setEditing={setEditing}
              onAdd={() => setOpen('add')}
              onTheme={() => setOpen('theme')}
              target={target}
              onShown={targetShown}
            />
          )}
        </main>
        {navigation && phone && <BottomBar {...navigation} />}
      </div>
      <NewVersion />
      {open === 'add' && dashboard && <AddWidgetDialog dashboard={dashboard} onClose={close} />}
      {open === 'dashboard' && <NameDialog dashboard={undefined} onClose={close} />}
      {open === 'theme' && deck && <ThemeDialog settings={deck.settings} onClose={close} />}
      {open === 'palette' && deck && (
        <Palette destinations={destinations(deck)} openResult={openResult} onClose={close} />
      )}
      {ResultDialog && <ResultDialog id={result.id} onClose={() => setResult(null)} />}
    </DeckContext>
  )
}

void mount(<App />)
