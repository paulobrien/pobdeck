import { expect, it } from 'vitest'
import { chooseLanguage, chooseLocale, fillMessage } from '../src/shared/language.js'
import { ok, refused, command } from './helpers.js'

it('uses the language that was chosen, whatever the browser prefers', () => {
  expect(chooseLanguage('fr', ['en-GB'])).toBe('fr')
  expect(chooseLanguage('en', ['fr-FR'])).toBe('en')
})

it('follows the browser only to languages that are finished', () => {
  expect(chooseLanguage('system', ['fr-FR', 'en-GB'])).toBe('en')
  expect(chooseLanguage('system', ['de'])).toBe('en')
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
