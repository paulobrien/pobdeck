import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const src = path.join(import.meta.dirname, '..', 'src')
const folder = path.join(src, 'app', 'languages')
const load = (file) => import(pathToFileURL(file).href)

const { LANGUAGES, isUnfinished } = await load(path.join(src, 'shared', 'language.ts'))
const files = readdirSync(folder)
const code = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && entry.parentPath !== folder)
  .map((entry) => readFileSync(path.join(entry.parentPath, entry.name), 'utf8'))
  .join('\n')
  .replaceAll('\r\n', '\n')

// A sentence the Worker writes with one number in it is found with {count} in that place.
const written = code + code.replaceAll(/\$\{[^{}]*\}/g, '{count}')
const isQuoted = (text) => ["'", '`', '"'].some((quote) => written.includes(quote + text + quote))

const names = (text) => new Set([...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name))
/** What the owner has no use for: the kind of record, which would need its gender, and its id. */
const MAY_LEAVE_OUT = ['type', 'id', 'version']
const formsOf = (translated) =>
  typeof translated === 'string' ? { other: translated } : translated

test('every language but English has a file, and every file is in the list', () => {
  const listed = Object.keys(LANGUAGES).filter((language) => language !== 'en')
  assert.deepEqual(files.map((file) => path.basename(file, '.ts')).sort(), listed.sort())
})

const { default: french } = await load(path.join(folder, 'fr.ts'))

for (const file of files) {
  const language = path.basename(file, '.ts')
  const { default: messages } = await load(path.join(folder, file))

  // New words do not compile without French. This keeps the other languages from falling behind.
  test(`${language}: every message is there, unless the language is unfinished`, () => {
    if (isUnfinished(language)) return
    assert.deepEqual(
      Object.keys(french).filter((english) => !(english in messages)),
      [],
    )
  })

  test(`${language}: every message keeps its values`, () => {
    for (const [english, translated] of Object.entries(messages)) {
      const { other, ...forms } = formsOf(translated)
      assert.ok(names(other).isSubsetOf(names(english)), other)
      for (const name of names(english).difference(names(other))) {
        assert.ok(MAY_LEAVE_OUT.includes(name), `{${name}}: ${english}`)
      }
      for (const form of Object.values(forms)) {
        // The form for one can say it in words, but no form can use a value that is not there.
        assert.ok(names(form).isSubsetOf(names(english)), form)
      }
      for (const form of [other, ...Object.values(forms)]) assert.notEqual(form.trim(), '', english)
    }
  })

  test(`${language}: every plural form is one the language has`, () => {
    const { pluralCategories } = new Intl.PluralRules(language).resolvedOptions()
    for (const translated of Object.values(messages)) {
      for (const form of Object.keys(formsOf(translated))) {
        assert.ok(pluralCategories.includes(form), `${form}: ${JSON.stringify(translated)}`)
      }
    }
  })

  test(`${language}: every message is used`, () => {
    const unused = Object.keys(messages).filter((english) => {
      const [, words, note] = /^(.*?)(?:\|(setting|field))?$/s.exec(english)
      if (note === 'field') return !isQuoted(words) && !new RegExp(`\\b${words}\\??:`).test(code)
      return !isQuoted(words)
    })
    assert.deepEqual(unused, [])
  })
}

test('fr: no line can break before : ; ? ! or inside « »', () => {
  const texts = Object.values(french).flatMap((translated) => Object.values(formsOf(translated)))
  assert.deepEqual(
    texts.filter((text) => / [:;?!»]|« |[\w}][;?!]/.test(text)),
    [],
  )
})
