import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { DatabaseError, ensureDatabases } from './ensure-database.mjs'
import { parseJsonc } from './update.mjs'

/** Stands in for Wrangler, and notes what it was asked. */
function account(...names) {
  const asked = []
  const wrangler = (...args) => {
    asked.push(args.join(' '))
    if (args[1] === 'list') return JSON.stringify(names.map((name) => ({ name })))
    names.push(args[2])
    return ''
  }
  return { asked, wrangler }
}
const config = parseJsonc(readFileSync('wrangler.jsonc', 'utf8'))

test('makes the database on the first deployment only', () => {
  const { asked, wrangler } = account('another')
  assert.deepEqual(ensureDatabases(config, wrangler), ['pobdeck'])
  assert.deepEqual(asked, ['d1 list --json', 'd1 create pobdeck'])
  assert.deepEqual(ensureDatabases(config, wrangler), [])
  assert.equal(asked.filter((command) => command.startsWith('d1 create')).length, 1)
})

test('leaves a database alone when Cloudflare has written its id', () => {
  const { asked, wrangler } = account()
  const database = { binding: 'DB', database_name: 'mine', database_id: 'an-id' }
  assert.deepEqual(ensureDatabases({ d1_databases: [database] }, wrangler), [])
  assert.deepEqual(asked, [])
})

test('makes nothing when the list of databases cannot be read', () => {
  const asked = []
  const refuse = (...args) => {
    asked.push(args[1])
    throw new DatabaseError('Authentication error')
  }
  assert.throws(() => ensureDatabases(config, refuse), DatabaseError)
  assert.deepEqual(asked, ['list'])
})
