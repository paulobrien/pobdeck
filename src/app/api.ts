import type { ModuleName, PageChoice } from '../shared/pages.js'
import type { LabelColour } from '../shared/colours.js'
import type { Box } from '../shared/grid.js'
import type { IconName } from '../shared/icons.js'
import type { Height, Style } from '../shared/look.js'
import type { LanguageSetting } from '../shared/language.js'
import type { Colours, Corners } from '../shared/theme.js'
import { t, translate } from './language.js'

export interface Actor {
  name: string
  via: 'ui' | 'mcp'
  client: string | null
}
export type Appearance = 'system' | 'light' | 'dark'
export interface Settings {
  name: string
  appearance: Appearance
  theme: string
  timeZone: string
  dayStart: number
  language: LanguageSetting
  pages: PageChoice[]
  modulesOff: ModuleName[]
  /** Ids of those the owner has placed. The deck's list is already in order. */
  dashboardOrder: string[]
  /** Whether items have comments. */
  comments: boolean
  version: number
}
/** A comment that waits for an agent. */
export interface WaitingComment {
  id: string
  type: string
  /** The id of what it is about. */
  item: string
}
export interface Theme {
  id: string
  name: string
  builtIn: boolean
  version?: number
  corners?: Corners
  light?: Colours
  dark?: Colours
}
export interface DashboardInfo {
  id: string
  name: string
  icon?: IconName
  version: number
}
export interface DashboardData extends DashboardInfo {
  widgets: Widget[]
}
export interface Widget<Values = Record<string, unknown>> {
  id: string
  type: string
  title: string
  settings: Values
  dashboard: string
  position: Box
  phone: Box
  height: Height
  style: Style
  icon?: IconName
  colour?: LabelColour
  version: number
}
/** The parts of JSON schema that widget settings use. */
export interface FieldSchema {
  type?: string
  title?: string
  description?: string
  default?: unknown
  enum?: string[]
  /** What to call each choice, in place of its value. */
  labels?: Record<string, string>
  /** A read command and the list in its result to choose from, by `id` and `name`. */
  optionsFrom?: { command: string; list: string }
  /** `markdown`, or a module's own input for this value, by its name in `editors`. */
  editor?: string
  /** Shown only while another setting beside it is one of these. */
  when?: { field: string; is: string[] }
  format?: string
  minLength?: number
  maxLength?: number
  minimum?: number
  maximum?: number
  maxItems?: number
  items?: FieldSchema
  properties?: Record<string, FieldSchema>
  required?: string[]
}
export interface WidgetType {
  type: string
  title: string
  description: string
  defaultSize: { w: number; h: number }
  defaultStyle: Style
  canFit: boolean
  settings: FieldSchema
}
export interface Activity {
  id: string
  summary: string
  at: string
  by: Actor
  canUndo: boolean
  changes: { type: string; id: string; title: string }[]
}
export interface RecordState {
  data: Record<string, unknown>
  inTrash: boolean
}
export interface ChangeDetail {
  id: string
  title: string
  before: RecordState | null
  after: RecordState
}
export interface TrashItem {
  type: string
  id: string
  title: string
  deletedAt: string
  deletedBy: Actor
}

/** Why a command did not work. The other codes come from the deck, such as `conflict`. */
export class CommandFailure extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}
export class SignedOutError extends CommandFailure {
  constructor() {
    super('signed_out', t('Your sign-in has run out. Sign in again to carry on.'))
  }
}

/** Browsers send up to 64 KB for a page that is closing, over all its requests. */
const MAX_LEAVING = 60_000

/** `leaving` lets it finish even if the page closes, unless it is too long. */
export async function runCommand<Result>(
  name: string,
  input: object = {},
  { leaving = false } = {},
): Promise<Result> {
  const body = JSON.stringify(input)
  const response = await fetch(`/api/commands/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: leaving && new Blob([body]).size < MAX_LEAVING,
    // Access can answer with a redirect to its sign-in page, which a script cannot follow.
    redirect: 'manual',
  }).catch(() => {
    throw new CommandFailure('offline', t('The deck could not be reached. Check your connection.'))
  })
  if (response.status === 401 || response.type === 'opaqueredirect') throw new SignedOutError()
  const answer = await response.json().catch(() => null)
  if (!response.ok || answer === null) {
    const { code = 'other', message, template = message, values } = answer?.error ?? {}
    throw new CommandFailure(
      code,
      template ? translate(template, values) : t('The deck did not respond. Try again.'),
    )
  }
  return answer as Result
}
