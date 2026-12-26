import { Fragment, type ReactNode } from 'react'
import {
  fillMessage,
  LANGUAGES,
  pickForm,
  withoutNote,
  type Language,
  type MessageValues,
  type PluralForms,
} from '../shared/language.js'
import type french from './languages/fr.js'

type French = typeof french
/** What the file of a language holds. The types ask for all of French, and a test for the rest. */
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

let language: Language = 'en'
let dateLocale = 'en-GB'
let messages: Record<string, string | PluralForms> = {}

export const currentLanguage = () => language
/** What to give `toLocaleString` and the like, so that dates match the words around them. */
export const locale = () => dateLocale

/** Only `applyLanguage` uses this. Without words, the ones already here are kept. */
export function setWords(next: Language, nextLocale: string, words = messages) {
  language = next
  dateLocale = nextLocale
  messages = words
}

const lookUp = (text: string) => {
  const found = messages[text]
  return typeof found === 'string' ? found : undefined
}
const fill = (text: string, values: MessageValues = {}) =>
  fillMessage(text, values, (value) => value.toLocaleString(dateLocale))

/**
 * For words that come from the Worker, such as what an error says. They can have one number in
 * them, which their translation has as {count}. Any without a translation stay in English.
 */
export function translate(text: string, values?: MessageValues): string {
  const found = lookUp(text)
  if (found !== undefined) return fill(found, values)
  const [number, ...others] = text.match(/\d+/g) ?? []
  if (number !== undefined && others.length === 0) {
    const forms = messages[text.replace(number, '{count}')]
    const count = Number(number)
    if (forms)
      return fill(typeof forms === 'string' ? forms : pickForm(language, count, forms), { count })
  }
  return fill(text, values)
}

/** For the name of a widget's setting or of one of its choices, which can mean something else elsewhere. */
export const translateSetting = (text: string) => lookUp(`${text}|setting`) ?? translate(text)

/** Words in the language of the page. Call it while drawing, not when a file loads. */
export const t = (message: Message, values?: MessageValues) =>
  fill(lookUp(message) ?? withoutNote(message), values)

/** A name such as a widget's, to go inside a sentence. German keeps the capitals of its nouns. */
export const inSentence = (name: string) =>
  'capitalNouns' in LANGUAGES[language] ? name : name.toLocaleLowerCase(language)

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

/** What an entry in the activity log says. It is saved in English, so older entries work too. */
export function translateSummary(summary: string): string {
  const undone = /^(Undid|Redid): (.*)$/s.exec(summary)
  if (undone) {
    const change = translateSummary(undone[2]!)
    return t(undone[1] === 'Undid' ? 'Undid: {change}' : 'Redid: {change}', { change })
  }
  const emailed = /^Emailed (.+?)(?: about (.+))?$/s.exec(summary)
  if (emailed) {
    const [, name, title] = emailed
    return title
      ? t('Emailed {name} about {title}', { name: name!, title })
      : t('Emailed {name}', { name: name! })
  }
  const ended = /^(Restored|Permanently deleted) a (.+)$/.exec(summary)
  if (ended) {
    const type = ended[2]!
    return ended[1] === 'Restored'
      ? t('Restored a {type}', { type })
      : t('Permanently deleted a {type}', { type })
  }
  return translate(summary)
}
