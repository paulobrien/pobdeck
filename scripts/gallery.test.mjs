import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'

const modules = path.join(import.meta.dirname, '..', 'src', 'modules')

test('the owner can see every type of widget in the gallery', () => {
  const missing = readdirSync(modules).flatMap((name) => {
    const read = (file) => {
      const place = path.join(modules, name, file)
      return existsSync(place) ? readFileSync(place, 'utf8') : ''
    }
    const types = [...read('module.ts').matchAll(/^ {6}type: '(\w+)'/gm)].map(([, type]) => type)
    return types.filter((type) => !new RegExp(`^ {2}${type}: \\{`, 'm').test(read('gallery.tsx')))
  })
  assert.deepEqual(missing, [])
})
