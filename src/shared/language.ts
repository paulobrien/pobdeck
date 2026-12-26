/**
 * Every language the page can be in. The words of each are in `src/app/languages`, in a file with
 * the same code, except English, which the page is written in.
 */
export const LANGUAGES = {
  en: { name: 'English', locale: 'en-GB' },
  de: { name: 'Deutsch', locale: 'de-DE', capitalNouns: true },
  es: { name: 'Español', locale: 'es-ES' },
  fr: { name: 'Français', locale: 'fr-FR' },
} satisfies Record<string, LanguageInfo>

interface LanguageInfo {
  /** In its own words, for people who cannot read the language the page is in. */
  name: string
  /** For dates and numbers, if the browser has none for this language. */
  locale: string
  /** Its nouns start with a capital wherever they are. */
  capitalNouns?: true
  /** Not translated throughout yet, so only used by those who choose it. */
  unfinished?: boolean
}
export type Language = keyof typeof LANGUAGES
export type LanguageSetting = 'system' | Language
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as Language[]

export const isLanguage = (code: string | null): code is Language =>
  code !== null && Object.hasOwn(LANGUAGES, code)
export const isUnfinished = (code: LanguageSetting) =>
  code !== 'system' && (LANGUAGES[code] as LanguageInfo).unfinished === true

const languageOf = (tag: string) => tag.split('-')[0]!.toLowerCase()

/** The language of the page. `preferred` are the browser's, such as fr-CA, with the best first. */
export function chooseLanguage(setting: LanguageSetting, preferred: readonly string[]): Language {
  if (setting !== 'system') return setting
  const languages = preferred.map(languageOf).filter(isLanguage)
  return languages.find((language) => !isUnfinished(language)) ?? 'en'
}

/** How to write dates and numbers: as the browser does, unless it is set to another language. */
export function chooseLocale(setting: LanguageSetting, preferred: readonly string[]): string {
  if (setting === 'system') return preferred[0] ?? LANGUAGES.en.locale
  return preferred.find((tag) => languageOf(tag) === setting) ?? LANGUAGES[setting].locale
}

export type MessageValues = Record<string, string | number>

/** Puts values where a message names them, such as {count}. */
export const fillMessage = (
  message: string,
  values: MessageValues,
  formatNumber: (value: number) => string = String,
) =>
  message.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const value = values[name]
    if (value === undefined) return whole
    return typeof value === 'number' ? formatNumber(value) : value
  })

/**
 * The forms a message takes with a count, by the names that `Intl.PluralRules` uses. French has
 * `one` and `other`, and Polish has `few` and `many` too. `other` stands in for any left out.
 */
export type PluralForms = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>

export const pickForm = (language: string, count: number, forms: PluralForms): string =>
  forms[new Intl.PluralRules(language).select(count)] ?? forms.other

/** English that needs more than one translation has a note after a bar, as in `None|priority`. */
export const withoutNote = (message: string) => message.replace(/\|[^|]*$/, '')
