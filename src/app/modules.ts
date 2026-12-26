import type { ModuleScreen, ModuleUi } from './deck.js'
import { t } from './language.js'

const folders = Object.entries(
  import.meta.glob<ModuleUi>('../modules/*/ui.tsx', { eager: true, import: 'default' }),
).map(([path, ui]) => ({ name: path.split('/').at(-2)!, ui }))
const modules = folders.map(({ ui }) => ui)

let off: ReadonlySet<string> = new Set()

/** Follows the settings. The page draws again after each change to them. */
export function setModulesOff(names: readonly string[]) {
  off = new Set(names)
}
export const isModuleOff = (name: string | undefined) => name !== undefined && off.has(name)

/** Those that are turned on, for what the page offers. What it already has uses `modules`. */
const active = () => folders.flatMap(({ name, ui }) => (off.has(name) ? [] : [ui]))

const ownerOf = (has: (ui: ModuleUi) => boolean) => folders.find(({ ui }) => has(ui))?.name
export const moduleOfWidget = (type: string) => ownerOf(({ widgets }) => !!widgets?.[type])
export const moduleOfRecord = (type: string) => ownerOf(({ results }) => !!results?.[type])

export const widgetComponents = Object.assign(
  {},
  ...modules.map((ui) => ui.widgets),
) as NonNullable<ModuleUi['widgets']>

export const gallery: NonNullable<ModuleUi['gallery']> = Object.assign(
  {},
  ...modules.map((ui) => ui.gallery),
)

export const screens = modules.flatMap(({ screen }) => screen ?? [])

/** What the owner knows a module as: the name of its page, or of its part of Settings. */
export function moduleTitle(name: string): string {
  const ui = folders.find((folder) => folder.name === name)?.ui
  const title = ui?.screen?.title ?? ui?.settings?.title
  return title ? t(title) : name
}

export const resultTypes: NonNullable<ModuleUi['results']> = Object.assign(
  {},
  ...modules.map(({ results }) => results),
)

/** The picture of the page that each type of record belongs to. */
export const typeIcons: Record<string, ModuleScreen['icon']> = Object.fromEntries(
  modules.flatMap(({ results, screen }) =>
    screen ? Object.keys(results ?? {}).map((type) => [type, screen.icon]) : [],
  ),
)

export const quickAdds = () =>
  active()
    .flatMap(({ quickAdd }) => quickAdd ?? [])
    .sort((a, b) => a.order - b.order)

export const settingEditors: NonNullable<ModuleUi['editors']> = Object.assign(
  {},
  ...modules.map(({ editors }) => editors),
)

const namer = folders.find(({ ui }) => ui.useNamedValues)

/** Without a module for it, or while that is off, there are no values. */
export const useNamedValues: NonNullable<ModuleUi['useNamedValues']> = (wanted) =>
  // Always the same hook, so that turning the module off does not change their order.
  (namer?.ui.useNamedValues ?? noValues)(isModuleOff(namer?.name) ? [] : wanted)
const noValues = () => ({})

export const settingsSections = () => active().flatMap(({ settings }) => settings ?? [])

export const addPicture = () => active().find((ui) => ui.addPicture)?.addPicture

export const makeTask = () => active().find((ui) => ui.makeTask)?.makeTask

export const dayItems = () => active().flatMap(({ dayItems }) => dayItems ?? [])

export const dayPages = () => active().flatMap(({ dayPage }) => dayPage ?? [])

export const exporters = modules.flatMap(({ exportFiles }) => exportFiles ?? [])

export const linkTargets = () => active().flatMap(({ linkTargets }) => linkTargets ?? [])

/** Widget types whose title the dashboard leaves out. */
export const ownTitles = new Set(modules.flatMap(({ ownTitle }) => ownTitle ?? []))
