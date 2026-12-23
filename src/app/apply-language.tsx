import {
  chooseLanguage,
  chooseLocale,
  isLanguage,
  type LanguageSetting,
  type PluralForms,
} from '../shared/language.js'
import { currentLanguage, setWords } from './language.js'

const STORAGE_KEY = 'pobdeck-language'
const files = import.meta.glob<Record<string, string | PluralForms>>('./languages/*.ts', {
  import: 'default',
})

/** Load the page's language before it is drawn. Whatever is on the page has to be drawn again. */
export async function applyLanguage(setting: LanguageSetting) {
  const language = chooseLanguage(setting, navigator.languages)
  const locale = chooseLocale(setting, navigator.languages)
  if (language === currentLanguage()) setWords(language, locale)
  else {
    try {
      const words = language === 'en' ? {} : await files[`./languages/${language}.ts`]!()
      setWords(language, locale, words)
    } catch {
      // Offline, or a newer version has been deployed. Carry on in the language already here.
      return
    }
  }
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
