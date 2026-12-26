import type { DeckModule, WidgetType } from './modules.js'

/** Every folder in `src/modules` with a `module.ts` is part of the deck. */
export const modules: readonly DeckModule[] = Object.values(
  import.meta.glob<DeckModule>('../modules/*/module.ts', { eager: true, import: 'default' }),
)

export const widgetTypes: readonly WidgetType[] = modules.flatMap((module) => module.widgets ?? [])

/** The module that a widget type, record type or command belongs to. None for the core's own. */
const moduleWith = (has: (module: DeckModule) => boolean) => modules.find(has)?.name
export const moduleOfWidget = (type: string) =>
  moduleWith(({ widgets }) => widgets?.some((widget) => widget.type === type) ?? false)
export const moduleOfRecord = (type: string) =>
  moduleWith(({ recordTypes }) => recordTypes?.some(({ name }) => name === type) ?? false)
export const moduleOfCommand = (command: string) =>
  moduleWith(({ commands }) => commands?.some(({ name }) => name === command) ?? false)

export const findWidgetType = (type: string) =>
  widgetTypes.find((candidate) => candidate.type === type)
