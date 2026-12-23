import { Fragment, type ReactNode } from 'react'
import {
  chooseLanguage,
  chooseLocale,
  fillMessage,
  type Language,
  type LanguageSetting,
  type MessageValues,
} from '../shared/language.js'
import type { fr } from './languages/fr.js'

/** The English words of anything that can be translated. One without French does not compile. */
export type Message = keyof typeof fr

const STORAGE_KEY = 'pobdeck-language'
const LOADERS: Record<Exclude<Language, 'en'>, () => Promise<Record<string, string>>> = {
  fr: async () => (await import('./languages/fr.js')).fr,
}

let language: Language = 'en'
let dateLocale = chooseLocale('system', navigator.languages)
let messages: Record<string, string> = {}
let plurals = new Intl.PluralRules(language)

/** What to give `toLocaleString` and the like, so that dates match the words around them. */
export const locale = () => dateLocale

/** Load the page's language before it is drawn. Whatever is on the page has to be drawn again. */
export async function applyLanguage(setting: LanguageSetting) {
  const next = chooseLanguage(setting, navigator.languages)
  if (next !== language) {
    try {
      messages = next === 'en' ? {} : await LOADERS[next]()
    } catch {
      // Offline, or a newer version has been deployed. Carry on in the language already here.
      return
    }
    language = next
    plurals = new Intl.PluralRules(next)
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
  await applyLanguage(saved === 'en' || saved === 'fr' ? saved : 'system')
}

/** For words that come from the Worker. Any without a translation stay in English. */
export const translate = (text: string, values: MessageValues = {}) =>
  fillMessage(messages[text] ?? text, values, (value) => value.toLocaleString(dateLocale))

/** Words in the language of the page. Call it while drawing, not when a file loads. */
export const t = (message: Message, values?: MessageValues) => translate(message, values)

/** Like `t`, for a count. Which form to use depends on the language: French has 0 as singular. */
export const plural = (count: number, one: Message, other: Message, values?: MessageValues) =>
  t(plurals.select(count) === 'one' ? one : other, { count, ...values })

/** Like `t`, with elements such as links where the message names them. */
export const rich = (message: Message, elements: Record<string, ReactNode>): ReactNode[] =>
  translate(message)
    .split(/\{(\w+)\}/)
    .map((part, index) => (index % 2 ? <Fragment key={index}>{elements[part]}</Fragment> : part))
