import { createContext, useContext, useEffect, useState, type ComponentType } from 'react'
import type { LucideIcon } from 'lucide-react'
import type { PageName } from '../shared/pages.js'
import type { IconName } from '../shared/icons.js'
import type { Message } from './language.js'
import {
  CommandFailure,
  runCommand,
  type DashboardInfo,
  type Settings,
  type WaitingComment,
  type Widget,
} from './api.js'

interface DeckState {
  /** Changes whenever anything in the deck does. */
  revision: number
  /** The owner's date, which depends on their time zone and when their day starts. */
  today: string
  /** Loads the latest deck. Call it after a command that writes. */
  refresh: () => Promise<void>
  /** Null until the deck has loaded. */
  settings: Settings | null
  dashboards: DashboardInfo[]
  /** None while comments are off. */
  waitingComments: WaitingComment[]
  /** Opens search. */
  search: () => void
}

export const DeckContext = createContext<DeckState>({
  revision: 0,
  today: '',
  refresh: async () => {},
  settings: null,
  dashboards: [],
  waitingComments: [],
  search: () => {},
})
export const useDeck = () => useContext(DeckContext)

const RETRY_MS = 10_000

/** Made-up answers to commands, for showing widgets that have nothing of the owner's to show. */
export const SampleContext = createContext<Record<string, (input: any) => unknown> | null>(null)

/** Runs a read command, and again whenever the deck changes or a new day starts. */
export function useCommand<Result>(name: string, input: object = {}) {
  const { revision, today } = useDeck()
  const [data, setData] = useState<Result | null>(null)
  const [error, setError] = useState<Error | null>(null)
  const [tries, setTries] = useState(0)
  const body = JSON.stringify(input)
  const sample = useContext(SampleContext)?.[name]

  useEffect(() => {
    if (sample) return
    let current = true
    let timer: ReturnType<typeof setTimeout> | undefined
    runCommand<Result>(name, JSON.parse(body)).then(
      (result) => {
        if (!current) return
        setData(result)
        setError(null)
      },
      (failure: Error) => {
        if (!current) return
        setError(failure)
        const code = failure instanceof CommandFailure ? failure.code : 'other'
        // Others would only be refused again.
        if (code === 'offline' || code === 'other') {
          timer = setTimeout(() => setTries((count) => count + 1), RETRY_MS)
        }
      },
    )
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [name, body, revision, today, tries, sample])
  if (sample) return { data: sample(input) as Result, error: null, code: null }
  return {
    data,
    error: error && error.message,
    code: error instanceof CommandFailure ? error.code : null,
  }
}

export interface Badge {
  count: number
  /** Says what is counted, such as “3 due”. */
  label: string
}

export interface ModuleScreen {
  name: PageName
  title: Message
  icon: LucideIcon
  /**
   * `path` is what follows the name in the address, such as `board` in `#/tasks/board`. It starts
   * with a `PageHeader`.
   */
  component: ComponentType<{ path: string }>
  /** How many things there need the owner, for the side bar. */
  useBadge?: () => Badge | null
  /** True if it fills the window with panes that scroll by themselves. */
  fills?: boolean
}

/** A section of the Settings page, at `#/settings/name`. */
export interface SettingsSection {
  name: string
  title: Message
  icon: LucideIcon
  component: ComponentType
}

export type GalleryGroup =
  | 'Calendar'
  | 'Tasks and habits'
  | 'Notes'
  | 'Tracker'
  | 'Live data'
  | 'Words and numbers'
  | 'Pictures'
  | 'Web pages and code'

/** How the page for choosing a widget shows one type of it. */
export interface GalleryEntry {
  group: GalleryGroup
  /** A few words for the owner. The description in `module.ts` is for agents. */
  about: Message
  /** Stands for it if there is nothing to show. */
  icon: IconName
  /** Puts it among those suggested, lowest first. */
  suggested?: number
  /** Settings for its picture, given what `own` found. */
  settings?: (own: any) => Record<string, unknown>
  /** The owner's things that its picture shows, and made-up ones for when there are none. */
  own?: {
    command: string
    input: (today: string) => object
    isEmpty: (data: any) => boolean
    /** By the name of each command that the widget runs. */
    sample?: (today: string) => Record<string, (input: any) => unknown>
  }
  /** In place of a picture of what is being set up, for a type that cannot show one. */
  noPreview?: Message
}

/** What a module's `ui.tsx` exports: a component for each of its widget types. */
export interface ModuleUi {
  // Each component knows the settings of its own type, which the Worker has checked.
  widgets?: Record<string, ComponentType<{ widget: Widget<any> }>>
  /** How each of its widget types looks where the owner chooses one. */
  gallery?: Record<string, GalleryEntry>
  /** Widget types that draw their own title, or none. */
  ownTitle?: string[]
  /** Its part of the Settings page. */
  settings?: SettingsSection
  /** Shows values from other services by the names given to them, for custom HTML. */
  useNamedValues?: (wanted: NamedValue[]) => Record<string, unknown>
  /** A page of its own at `#/name`, linked beside the dashboards. */
  screen?: ModuleScreen
  /** How the search palette opens each of its record types, by name. */
  results?: Record<string, ResultType>
  /** What the search palette can add from the text typed there. */
  quickAdd?: QuickAdd[]
  /** Inputs that its widget settings name with `editor`. */
  editors?: Record<string, SettingEditor>
  /** Its things that text can link to, for the editor. */
  linkTargets?: LinkTargets
  /** Keeps a picture that is put in some text, and says where it is. */
  addPicture?: (file: File) => Promise<string>
  /** Makes a task of some words in a text, and says where it is. */
  makeTask?: (title: string, notes: string) => Promise<string>
  /** What it has for a date, shown beside the calendar. Nothing when there is nothing. */
  dayItems?: ComponentType<{ date: string }>
  /** Its page for a date, linked from the calendar. */
  dayPage?: { label: Message; address: (date: string) => string }
  /** Files for the download of everything, in a form that other apps can use. */
  exportFiles?: ExportFiles
}

/** A value in what another service says: which reading, and where in its reply. */
export interface NamedValue {
  name: string
  reading: string
  value: string
}

export interface ExportedRecord {
  id: string
  deletedAt: string | null
  data: Record<string, unknown>
}
/** `pictures` gives the path of each picture in the download, by its id. */
export type ExportFiles = (
  records: Record<string, ExportedRecord[]>,
  pictures: Map<string, string>,
) => { path: string; text: string }[]

export interface LinkTargets {
  label: Message
  load: () => Promise<{ title: string; address: string }[]>
  /** Adds one. The address is known at once, and `done` says when it is there. */
  create?: (title: string) => { address: string; done: Promise<unknown> }
}

/** An input for one widget setting. The label and hint are drawn around it. */
export type SettingEditor = ComponentType<{
  id: string
  value: string
  onChange: (value: string) => void
  required: boolean
  /** In a settings form, the settings beside it and those around the list it is in. */
  values?: Record<string, unknown>
}>

export interface ResultType {
  label: Message
  /** Shows one record. Open while it is on the page. */
  dialog?: ComponentType<{ id: string; onClose: () => void }>
  /** In place of a dialog: the address of the record's own page. */
  address?: (id: string) => string
}

export interface QuickAdd {
  /** Such as “Add task”. */ label: Message
  /** Lower comes first. Enter adds the first when nothing is found. */
  order: number
  maxLength: number
  /** Can give words for the owner in place of “Added”. */
  add: (text: string) => Promise<unknown>
}
