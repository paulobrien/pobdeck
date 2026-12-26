import type { Message } from './language.js'
import { resultTypes } from './modules.js'

const CORE_TYPES: Record<string, Message> = {
  dashboard: 'Dashboard',
  widget: 'Widget',
  theme: 'Theme',
  settings: 'Settings',
  comment: 'Comment',
}

/** What the page calls a kind of record. Some have no name, such as a day of a habit. */
export const typeLabel = (type: string): Message | undefined =>
  CORE_TYPES[type] ?? resultTypes[type]?.label

export const kinds = (): [type: string, label: Message][] => [
  ...Object.entries(CORE_TYPES),
  ...Object.entries(resultTypes).map(([type, { label }]): [string, Message] => [type, label]),
]
