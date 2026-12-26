import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  chooseLanguage,
  chooseLocale,
  fillMessage,
  isLanguage,
  pickForm,
  withoutNote,
} from '../src/shared/language.js'
import { inSentence, setWords, translate, translateSummary } from '../src/app/language.js'
import de from '../src/app/languages/de.js'
import es from '../src/app/languages/es.js'
import fr from '../src/app/languages/fr.js'
import { recordTypes } from '../src/worker/commands/types.js'
import { ok, refused, command } from './helpers.js'

it('uses the language that was chosen, whatever the browser prefers', () => {
  expect(chooseLanguage('fr', ['en-GB'])).toBe('fr')
  expect(chooseLanguage('en', ['fr-FR'])).toBe('en')
})

it('follows the browser to the first language it has', () => {
  expect(chooseLanguage('system', ['fr-CA', 'en-GB'])).toBe('fr')
  expect(chooseLanguage('system', ['nl', 'de-AT', 'fr-FR'])).toBe('de')
  expect(chooseLanguage('system', ['es-MX'])).toBe('es')
  expect(chooseLanguage('system', ['nl', 'en-GB', 'fr-FR'])).toBe('en')
  expect(chooseLanguage('system', ['nl'])).toBe('en')
  expect(chooseLanguage('system', [])).toBe('en')
})

it('writes dates as the browser does, unless it is set to another language', () => {
  expect(chooseLocale('system', ['de-DE', 'en'])).toBe('de-DE')
  expect(chooseLocale('fr', ['en-GB', 'fr-CA'])).toBe('fr-CA')
  expect(chooseLocale('fr', ['en-GB'])).toBe('fr-FR')
  expect(chooseLocale('system', [])).toBe('en-GB')
})

it('fills in values, and leaves the names of any that are missing', () => {
  expect(fillMessage('{a} of {b}, {c}', { a: 1, b: '{a}' })).toBe('1 of {a}, {c}')
})

it('uses as many plural forms as a language has', () => {
  const polish = { one: 'krok', few: 'kroki', many: 'kroków', other: 'kroku' }
  const forms = [1, 2, 5, 22, 1.5].map((count) => pickForm('pl', count, polish))
  expect(forms).toEqual(['krok', 'kroki', 'kroków', 'kroki', 'kroku'])
  expect(pickForm('fr', 0, { one: 'étape', other: 'étapes' })).toBe('étape')
  expect(pickForm('pl', 2, { other: 'kroku' })).toBe('kroku')
})

it('leaves the note about a meaning out of the English', () => {
  expect(withoutNote('None|priority')).toBe('None')
  expect(withoutNote('None')).toBe('None')
})

it('knows its languages, and nothing else', () => {
  const known = ['en', 'de', 'es', 'fr']
  expect([...known, 'system', 'toString', null].filter(isLanguage)).toEqual(known)
})

it('keeps the language with the settings', async () => {
  const read = async () =>
    (await ok<{ settings: { language: string } }>('deck_overview', {})).settings.language
  expect(await read()).toBe('system')
  const { activityId } = await ok<{ activityId: string }>('settings_update', {
    version: 1,
    language: 'fr',
  })
  expect(await read()).toBe('fr')
  await ok('settings_update', { version: 2, name: 'Maison' })
  expect(await read()).toBe('fr')
  await refused('settings_update', { version: 3, language: 'xx' }, 400, /./)
  expect(activityId).toBeTruthy()
})

it('sends the parts of a refusal, so that the page can translate it', async () => {
  await ok('settings_update', { version: 1, name: 'Maison' })
  const response = await command('settings_update', { version: 1, name: 'Home' })
  const { error } = await response.json<{
    error: { message: string; template: string; values: object }
  }>()
  expect(error.message).toContain('at version 2.')
  expect(error.template).toContain('at version {version}.')
  expect(error.values).toEqual({ version: 2 })
})

interface Setting {
  title?: string
  description?: string
  editor?: string
  labels?: Record<string, string>
  properties?: Record<string, Setting>
  items?: Setting
}

/** What the page shows of a widget or a setting. */
function wordsOf(setting: Setting): string[] {
  const { title, description, editor, labels, properties, items } = setting
  return [
    title,
    // The page leaves out what only agents need, and the list of icons.
    editor === 'icon' ? undefined : description?.split(/ (?:In Markdown|For agents):/)[0],
    ...Object.values(labels ?? {}),
    ...Object.values(properties ?? {}).flatMap(wordsOf),
    ...(items ? wordsOf(items) : []),
  ].filter((text) => text !== undefined)
}

describe('in French', () => {
  beforeEach(() => setWords('fr', 'fr-FR', fr))
  afterEach(() => setWords('en', 'en-GB', {}))

  it('translates sentences that the Worker wrote', () => {
    expect(translate('Moved a widget')).toBe('Widget déplacé')
    expect(translate('Added 3 tasks')).toBe('3 tâches ajoutées')
    expect(translate('Something else')).toBe('Something else')
    expect(translate('A deck holds up to {count} notes.', { count: 5000 })).toContain('notes')
  })

  it('translates what History shows, leaving names as they are', () => {
    expect(translateSummary('Undid: Redid: Edited a note')).toBe(
      'Annulation\u00a0: Rétablissement\u00a0: Note modifiée',
    )
    expect(translateSummary('Emailed Muse about Edited a note')).toBe(
      'E-mail envoyé à Muse au sujet de Edited a note',
    )
    expect(translateSummary('Restored a habit')).toBe('Élément restauré')
    expect(translateSummary('Permanently deleted 3 items')).toBe(
      '3 éléments supprimés définitivement',
    )
  })

  it('has words for every widget and its settings', async () => {
    const { types } = await ok<{ types: { title: string; settings: Setting }[] }>(
      'widget_types',
      {},
    )
    const missing = types.flatMap((type) => [...wordsOf(type), ...wordsOf(type.settings)])
    expect(missing.filter((text) => !(text in fr) && !(`${text}|setting` in fr))).toEqual([])
  })

  it('has a name for every field that History shows', () => {
    const PLAIN = ['id', 'x', 'y']
    const missing = recordTypes.flatMap(({ name, schema }) =>
      namesIn(z.toJSONSchema(schema, { io: 'output', unrepresentable: 'any' }) as Shape)
        .filter((field) => !PLAIN.includes(field) && !(`${field}|field` in fr))
        .map((field) => `${name}: ${field}`),
    )
    expect(missing).toEqual([])
  })
})

interface Shape {
  properties?: Record<string, Shape>
  items?: Shape
  anyOf?: Shape[]
}

const namesIn = ({ properties = {}, items, anyOf = [] }: Shape): string[] => [
  ...Object.keys(properties),
  ...[...Object.values(properties), ...(items ? [items] : []), ...anyOf].flatMap(namesIn),
]

describe('in other languages', () => {
  afterEach(() => setWords('en', 'en-GB', {}))

  it('translates into Spanish', () => {
    setWords('es', 'es-ES', es)
    expect(translate('Added 3 tasks')).toBe('3 tareas añadidas')
    expect(translateSummary('Undid: Edited a note')).toBe('Deshecho: Nota editada')
  })

  it('translates into German', () => {
    setWords('de', 'de-DE', de)
    expect(translate('Added 3 tasks')).toBe('3 Aufgaben hinzugefügt')
    expect(translateSummary('Restored a habit')).toBe('Eintrag wiederhergestellt')
  })

  it('makes a name fit inside a sentence, but keeps the capitals of German nouns', () => {
    setWords('fr', 'fr-FR', fr)
    expect(inSentence('Écran')).toBe('écran')
    setWords('de', 'de-DE', de)
    expect(inSentence('Hintergrund')).toBe('Hintergrund')
  })
})
