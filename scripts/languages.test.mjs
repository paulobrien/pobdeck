import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const src = path.join(import.meta.dirname, '..', 'src')
const languages = path.join(src, 'app', 'languages')

const catalogues = await Promise.all(
  readdirSync(languages).map(async (file) => {
    const name = path.basename(file, '.ts')
    const loaded = await import(pathToFileURL(path.join(languages, file)).href)
    return [name, loaded[name]]
  }),
)
const code = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && entry.parentPath !== languages)
  .map((entry) => readFileSync(path.join(entry.parentPath, entry.name), 'utf8'))
  .join('\n')
  .replaceAll('\r\n', '\n')

const names = (text) => [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort()

for (const [language, messages] of catalogues) {
  test(`${language}: every message keeps its values`, () => {
    for (const [english, translated] of Object.entries(messages)) {
      assert.notEqual(translated.trim(), '', english)
      assert.deepEqual(names(translated), names(english), english)
    }
  })

  test(`${language}: every message is used`, () => {
    const unused = Object.keys(messages).filter(
      (english) => !["'", '`', '"'].some((quote) => code.includes(quote + english + quote)),
    )
    assert.deepEqual(unused, [])
  })
}

test('fr: no line can break before : ; ? ! or inside « »', () => {
  const { fr } = Object.fromEntries(catalogues)
  const wrong = Object.values(fr).filter((text) => / [:;?!»]|« |[\w}][;?!]/.test(text))
  assert.deepEqual(wrong, [])
})
