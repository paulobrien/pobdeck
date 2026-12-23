import { Fragment, type ReactNode } from 'react'
import {
  chooseLanguage,
  chooseLocale,
  fillMessage,
  isLanguage,
  pickForm,
  withoutNote,
  type Language,
  type LanguageSetting,
  type MessageValues,
  type PluralForms,
} from '../shared/language.js'
import type french from './languages/fr.js'

type French = typeof french
/** What the file of a language holds. Only French has to be complete. */
export type Translation = {
  [English in keyof French]?: French[English] extends string ? string : PluralForms
}
type KeysWith<Value> = {
  [English in keyof French]: French[English] extends Value ? English : never
}[keyof French]

/** The English words of anything that can be translated. One without French does not compile. */
export type Message = KeysWith<string>
/** The same for words that go with a count, as they are for more than one. */
export type PluralMessage = KeysWith<PluralForms>

const STORAGE_KEY = 'pobdeck-language'
const files = import.meta.glob<Record<string, string | PluralForms>>('./languages/*.ts', {
  import: 'default',
})

let language: Language = 'en'
let dateLocale = chooseLocale('system', navigator.languages)
let messages: Record<string, string | PluralForms> = {}

/** What to give `toLocaleString` and the like, so that dates match the words around them. */
export const locale = () => dateLocale

/** Load the page's language before it is drawn. Whatever is on the page has to be drawn again. */
export async function applyLanguage(setting: LanguageSetting) {
  const next = chooseLanguage(setting, navigator.languages)
  if (next !== language) {
    try {
      messages = next === 'en' ? {} : await files[`./languages/${next}.ts`]!()
    } catch {
      // Offline, or a newer version has been deployed. Carry on in the language already here.
      return
    }
    language = next
  }
  dateLocale = chooseLocale(setting, navigator.languages)
  document.documentElement.lang = language
  // The deck holds the real setting. This copy avoids a flash of English on the next visit.
  try {
    localStorage.setItem(STORAGE_KEY, setting)
  } catch {
    // Storage can be blocked. The language still loads from the deck.
  }
}

/** The last known language, until the deck loads. */
export async function startLanguage() {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    // Storage can be blocked, so use the default.
  }
  await applyLanguage(isLanguage(saved) ? saved : 'system')
}

const lookUp = (text: string) => {
  const found = messages[text]
  return typeof found === 'string' ? found : undefined
}
const fill = (text: string, values: MessageValues = {}) =>
  fillMessage(text, values, (value) => value.toLocaleString(dateLocale))

/** For words that come from the Worker. Any without a translation stay in English. */
export const translate = (text: string, values?: MessageValues) =>
  fill(lookUp(text) ?? text, values)

/** Words in the language of the page. Call it while drawing, not when a file loads. */
export const t = (message: Message, values?: MessageValues) =>
  fill(lookUp(message) ?? withoutNote(message), values)

/** Like `t`, for words that go with a count. `one` is the English for exactly one. */
export function plural(count: number, one: string, other: PluralMessage, values?: MessageValues) {
  const forms = messages[other]
  const text =
    typeof forms === 'object' ? pickForm(language, count, forms) : count === 1 ? one : other
  return fill(text, { count, ...values })
}

/** Like `t`, with elements such as links where the message names them. */
export const rich = (message: Message, elements: Record<string, ReactNode>): ReactNode[] =>
  t(message)
    .split(/\{(\w+)\}/)
    .map((part, index) => (index % 2 ? <Fragment key={index}>{elements[part]}</Fragment> : part))
