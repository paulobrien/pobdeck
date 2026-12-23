/** Each has a file in `src/app/languages`, except English, which the page is written in. */
export const LANGUAGES = ['en', 'fr'] as const
export type Language = (typeof LANGUAGES)[number]
export type LanguageSetting = 'system' | Language

/** Not translated throughout yet, so only used by those who choose them. */
export const UNFINISHED: readonly Language[] = ['fr']

const LOCALES: Record<Language, string> = { en: 'en-GB', fr: 'fr-FR' }
const languageOf = (tag: string) => tag.split('-')[0]!.toLowerCase()

/** The language of the page. `preferred` are the browser's, such as fr-CA, with the best first. */
export function chooseLanguage(setting: LanguageSetting, preferred: readonly string[]): Language {
  if (setting !== 'system') return setting
  const offered = LANGUAGES.filter((language) => !UNFINISHED.includes(language))
  for (const tag of preferred) {
    const found = offered.find((language) => language === languageOf(tag))
    if (found) return found
  }
  return 'en'
}

/** How to write dates and numbers: as the browser does, unless it is set to another language. */
export function chooseLocale(setting: LanguageSetting, preferred: readonly string[]): string {
  if (setting === 'system') return preferred[0] ?? LOCALES.en
  return preferred.find((tag) => languageOf(tag) === setting) ?? LOCALES[setting]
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
