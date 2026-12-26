import { History, LayoutDashboard, Menu, PanelLeft, Plus, Search, Settings2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { arrangePages } from '../shared/pages.js'
import type { DashboardInfo, Settings } from './api.js'
import { NameDialog } from './dashboard-dialogs.js'
import type { Badge, ModuleScreen } from './deck.js'
import { Dialog } from './dialog.js'
import { Icon } from './icons.js'
import { t } from './language.js'
import { isModuleOff, screens } from './modules.js'
import { useRemembered } from './remembered.js'
import { useMedia } from './window.js'

/** On a phone, how many places are always in reach beside the first dashboard. */
const PHONE_PAGES = 3

export interface Navigation {
  dashboards: DashboardInfo[]
  settings: Settings
  /** The address of the page being shown, without its #. */
  current: string
}

interface Place {
  address: string
  label: string
  icon: ReactNode
  useBadge?: () => Badge | null
}

/** Module pages in the owner's order, without those that are off or left out. */
export function shownScreens(settings: Settings): ModuleScreen[] {
  return arrangePages(settings.pages).flatMap(({ page, shown }) =>
    shown && !isModuleOff(page) ? screens.filter(({ name }) => name === page) : [],
  )
}

const dashboardPlaces = (dashboards: DashboardInfo[]): Place[] =>
  dashboards.map(({ id, name, icon }) => ({
    address: id,
    label: name,
    icon: icon ? <Icon name={icon} /> : <LayoutDashboard />,
  }))
const pagePlaces = (settings: Settings): Place[] =>
  shownScreens(settings).map(({ name, title, icon: Drawing, useBadge }) => ({
    address: `/${name}`,
    label: t(title),
    icon: <Drawing />,
    ...(useBadge && { useBadge }),
  }))
const corePlaces = (): Place[] => [
  { address: '/history', label: t('History'), icon: <History /> },
  { address: '/settings', label: t('Settings'), icon: <Settings2 /> },
]

const noBadge = () => null

function PlaceLink({ place, current }: { place: Place; current: boolean }) {
  // A place always has the same one, so the order of hooks does not change.
  const badge = (place.useBadge ?? noBadge)()
  return (
    <li>
      <a
        href={`#${place.address}`}
        title={place.label}
        className="pds-side-nav-link"
        aria-current={current ? 'page' : undefined}
      >
        <span aria-hidden="true" className="pds-nav-icon">
          {place.icon}
        </span>
        <span className="pds-side-nav-label">{place.label}</span>
        {badge !== null && badge.count > 0 && (
          <>
            {' '}
            <span className="pds-side-nav-count">
              <span aria-hidden="true" className="pds-side-nav-number">
                {badge.count}
              </span>
              <span className="sr-only">{badge.label}</span>
            </span>
          </>
        )}
      </a>
    </li>
  )
}

function Section({
  title,
  places,
  current,
  action,
}: {
  title: string
  places: Place[]
  current: string
  action?: ReactNode
}) {
  return (
    <div className="pds-side-nav-section">
      <div className="pds-side-nav-section-header">
        <p className="pds-side-nav-title">{title}</p>
        {action}
      </div>
      <ul aria-label={title}>
        {places.map((place) => (
          <PlaceLink
            key={place.address}
            place={place}
            current={place.address.replace(/^\//, '') === current}
          />
        ))}
      </ul>
    </div>
  )
}

/** The design system's SideNav. */
export function SideBar({
  dashboards,
  settings,
  current,
  tight,
  onSearch,
}: Navigation & {
  /** Whether the page has panes of its own and needs the room. */
  tight: boolean
  onSearch: () => void
}) {
  const narrow = useMedia('(max-width: 64rem)')
  const crowded = useMedia('(max-width: 100rem)')
  const [folded, setFolded] = useRemembered<boolean | null>('side-bar-folded', null)
  const [tightFolded, setTightFolded] = useRemembered<boolean | null>('side-bar-folded-tight', null)
  const [adding, setAdding] = useState(false)
  const collapsed = tight ? (tightFolded ?? crowded) : (folded ?? narrow)
  const places = pagePlaces(settings)
  const label = t(collapsed ? 'Show the names of pages' : 'Show only icons')

  return (
    <nav
      aria-label={t('Main|navigation')}
      className="pds-side-nav deck-side-bar"
      data-collapsed={collapsed || undefined}
    >
      <div className="pds-side-nav-brand">
        <span className="pds-side-nav-label">{settings.name}</span>
        <button
          type="button"
          className="pds-side-nav-button"
          aria-label={label}
          title={label}
          onClick={() => (tight ? setTightFolded : setFolded)(!collapsed)}
        >
          <PanelLeft aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        className="pds-side-nav-search"
        aria-label={collapsed ? t('Search or add') : undefined}
        aria-keyshortcuts="Control+K Meta+K"
        title={t('Search (Ctrl+K or ⌘K)')}
        onClick={onSearch}
      >
        <Search aria-hidden="true" />
        <span>{t('Search or add')}</span>
        <kbd aria-hidden="true">{t('Ctrl K')}</kbd>
      </button>
      <div className="pds-side-nav-body">
        <Section
          title={t('Dashboards')}
          places={dashboardPlaces(dashboards)}
          current={current}
          action={
            !collapsed && (
              <button
                type="button"
                className="pds-side-nav-button"
                aria-label={t('Add dashboard')}
                title={t('Add dashboard')}
                onClick={() => setAdding(true)}
              >
                <Plus aria-hidden="true" />
              </button>
            )
          }
        />
        {places.length > 0 && <Section title={t('Pages')} places={places} current={current} />}
      </div>
      <ul className="pds-side-nav-footer">
        {corePlaces().map((place) => (
          <PlaceLink key={place.address} place={place} current={place.address === `/${current}`} />
        ))}
      </ul>
      {adding && <NameDialog dashboard={undefined} onClose={() => setAdding(false)} />}
    </nav>
  )
}

/** The design system's BottomNav, with everything that does not fit under More. */
export function BottomBar({ dashboards, settings, current }: Navigation) {
  const [open, setOpen] = useState(false)
  const pages = pagePlaces(settings)
  const [first, ...others] = dashboardPlaces(dashboards)
  const near = [...(first ? [first] : []), ...pages.slice(0, PHONE_PAGES)]
  const rest = [others, pages.slice(PHONE_PAGES), corePlaces()].filter(({ length }) => length > 0)
  const isCurrent = ({ address }: Place) => address.replace(/^\//, '') === current
  return (
    <>
      <nav aria-label={t('Main|navigation')} className="pds-bottom-nav">
        {near.map((place) => (
          <a
            key={place.address}
            href={`#${place.address}`}
            className="pds-bottom-nav-item"
            aria-current={isCurrent(place) ? 'page' : undefined}
          >
            <span aria-hidden="true" className="pds-nav-icon">
              {place.icon}
            </span>
            <span className="deck-clip">{place.label}</span>
          </a>
        ))}
        <button
          type="button"
          className="pds-bottom-nav-item"
          aria-haspopup="dialog"
          aria-current={near.some(isCurrent) ? undefined : 'true'}
          onClick={() => setOpen(true)}
        >
          <span aria-hidden="true" className="pds-nav-icon">
            <Menu />
          </span>
          <span className="deck-clip">{t('More')}</span>
        </button>
      </nav>
      {open && (
        <Dialog title={t('More')} size="sheet" onClose={() => setOpen(false)}>
          {(close) => (
            <nav aria-label={t('More')} className="deck-more">
              {rest.map((places, index) => (
                <ul key={index}>
                  {places.map((place) => (
                    <li key={place.address}>
                      <a
                        href={`#${place.address}`}
                        className="deck-nav-link"
                        aria-current={isCurrent(place) ? 'page' : undefined}
                        onClick={close}
                      >
                        <span aria-hidden="true" className="pds-nav-icon">
                          {place.icon}
                        </span>
                        {place.label}
                      </a>
                    </li>
                  ))}
                </ul>
              ))}
            </nav>
          )}
        </Dialog>
      )}
    </>
  )
}
