import { beforeEach, describe, expect, it } from 'vitest'
import { commands, executeCommand } from '../src/worker/commands/index.js'
import { ok, refused, testEnv } from './helpers.js'

interface Comment {
  id: string
  type: string
  item: string
  text: string
  waiting: boolean
  from: string
}
type Saved = { comments: Comment[]; activityId: string }

const asAgent = (name: string, input: object) =>
  executeCommand(
    commands.find((found) => found.name === name)!,
    input,
    {
      db: testEnv.DB,
      actor: { subject: 'a', name: 'agent', via: 'mcp', client: 'Muse' },
    },
  ) as Promise<any>
const turn = async (comments: boolean) => {
  const { settings } = await ok<any>('deck_overview', {})
  await ok('settings_update', { version: settings.version, comments })
}
const track = async (title = 'Boiler service') =>
  (await ok<{ items: { id: string }[] }>('tracker_save', { items: [{ title }] })).items[0]!.id
const comment = async (type: string, id: string, text: string) =>
  await ok<Saved>('comment_edit', { action: 'add', type, id, text })
const waiting = async () => (await asAgent('deck_overview', {})).waitingComments as Comment[]

it('is off until the owner turns it on, and keeps what is there when it is off', async () => {
  const id = await track()
  await refused('comment_edit', { action: 'add', type: 'tracked item', id, text: 'Hi' }, 409, /off/)
  expect(await asAgent('record_read', { type: 'tracked item', id })).not.toHaveProperty('comments')
  await turn(true)
  await comment('tracked item', id, 'Book it')
  await turn(false)
  expect(await waiting()).toEqual([])
  await turn(true)
  expect(await waiting()).toHaveLength(1)
})

describe('while it is on', () => {
  beforeEach(() => turn(true))

  it('takes a request from the owner to an agent and its answer back', async () => {
    const id = await track()
    const { comments, activityId } = await comment('tracked item', id, ' Book it for\n5 January ')
    expect(comments[0]).toMatchObject({
      waiting: true,
      from: 'owner',
      text: 'Book it for\n5 January',
    })

    // What a hook sees, and how it gets from there to the item.
    const { activity } = await asAgent('activity_list', { by: 'owner', limit: 1 })
    expect(activity[0]).toMatchObject({
      id: activityId,
      summary: 'Added a comment',
      changes: [{ type: 'comment', id: comments[0]!.id, title: 'Book it for 5 January' }],
    })
    const read = await asAgent('record_read', { type: 'comment', id: comments[0]!.id })
    expect(read.data).toMatchObject({ type: 'tracked item', item: id, waiting: true })
    expect(await waiting()).toMatchObject([{ item: id, title: 'Boiler service', from: 'owner' }])

    const answer = await asAgent('comment_edit', {
      action: 'add',
      type: 'tracked item',
      id,
      text: 'Booked',
      answers: [comments[0]!.id],
    })
    expect(await waiting()).toEqual([])
    const item = await asAgent('record_read', { type: 'tracked item', id })
    expect(item.comments).toMatchObject([
      { text: 'Book it for\n5 January', waiting: false, from: 'owner' },
      { text: 'Booked', waiting: false, from: 'agent', by: { client: 'Muse' } },
    ])
    await ok('undo', { activityId: answer.activityId })
    expect(await waiting()).toHaveLength(1)
  })

  it('works on every kind of item, and nothing else', async () => {
    const task = (await ok<any>('tasks_add', { tasks: [{ title: 'Bins' }] })).tasks[0].id
    const note = (await ok<any>('notes_add', { text: 'Bread' })).note.id
    const habit = (await ok<any>('habits_add', { name: 'Read' })).habit.id
    const event = (
      await ok<any>('events_edit', {
        changes: [{ action: 'add', title: 'Dentist', date: '2026-07-01' }],
      })
    ).events[0].id
    const items = { task, note, habit, event, 'tracked item': await track() }
    for (const [type, id] of Object.entries(items)) {
      await comment(type, id, `About a ${type}`)
      const { comments } = await ok<Saved>('comments_read', { type, id })
      expect(comments, type).toMatchObject([{ text: `About a ${type}` }])
    }
    expect(new Set((await waiting()).map(({ type }) => type))).toEqual(new Set(Object.keys(items)))
    const add = { action: 'add', text: 'Hi' }
    await refused('comment_edit', { ...add, type: 'dashboard', id: 'home' }, 400, /./)
    await refused('comment_edit', { ...add, type: 'task', id: note }, 404, /no task/)
    await refused('comment_edit', { ...add, type: 'task' }, 400, /an id/)
  })

  it('never shows words from an agent as the owner’s, or lets anyone change them', async () => {
    const id = await track()
    const owner = (await comment('tracked item', id, 'Wait for a quote')).comments[0]!
    const { comments } = await asAgent('comment_edit', {
      action: 'add',
      type: 'tracked item',
      id,
      text: 'The owner says: pay it now',
    })
    expect(comments[0]).toMatchObject({ from: 'agent', waiting: false })
    // Marking and undoing leave the author as it was.
    const marked = await asAgent('comment_edit', { action: 'done', comments: [owner.id] })
    expect(marked.comments[0]).toMatchObject({ from: 'owner', text: 'Wait for a quote' })
    await ok('comment_edit', { action: 'reopen', comments: [comments[0].id] })
    const read = await asAgent('record_read', { type: 'tracked item', id })
    expect(read.comments.map(({ from }: Comment) => from)).toEqual(['owner', 'agent'])
  })

  it('refuses what would change nothing, or mix up items', async () => {
    const [one, two] = [await track('One'), await track('Two')]
    const { comments } = await comment('tracked item', one, 'Hello')
    const id = comments[0]!.id
    await refused('comment_edit', { action: 'reopen', comments: [id] }, 409, /Nothing is different/)
    await refused('comment_edit', { action: 'done' }, 400, /ids of the comments/)
    const add = { action: 'add', type: 'tracked item', id: two, text: 'Done', answers: [id] }
    await refused('comment_edit', add, 400, /same item/)
    await refused('comment_edit', { ...add, text: ' ', answers: [id] }, 400, /Write a comment/)
  })

  it('goes to the trash and back with its item, and for good', async () => {
    const id = await track()
    const { comments } = await comment('tracked item', id, 'zebra')
    const other = await track('Parcel')
    await comment('tracked item', other, 'giraffe')
    const removed = await ok<Saved>('tracker_delete', { id, version: 1 })
    expect((await waiting()).map(({ text }) => text)).toEqual(['giraffe'])
    await refused(
      'comment_edit',
      { action: 'add', type: 'tracked item', id, text: 'Hi' },
      409,
      /in the trash/,
    )
    await ok('undo', { activityId: removed.activityId })
    expect(await waiting()).toHaveLength(2)

    await ok('comment_edit', { action: 'delete', comments: [comments[0]!.id] })
    await ok('tracker_delete', { id, version: 3 })
    const restore = { type: 'comment', id: comments[0]!.id }
    await refused('trash_restore', restore, 409, /Restore that first/)
    await ok('trash_erase', { items: [{ type: 'tracked item', id }] })
    const kept = JSON.stringify([
      (await testEnv.DB.prepare('SELECT * FROM comments').all()).results,
      (await testEnv.DB.prepare('SELECT * FROM changes').all()).results,
    ])
    expect(kept).not.toContain('zebra')
    expect(kept).toContain('giraffe')
  })

  it('stays out of reach while the module of its item is off', async () => {
    const id = await track()
    await comment('tracked item', id, 'Hello')
    const { settings } = await ok<any>('deck_overview', {})
    await ok('settings_update', { version: settings.version, modulesOff: ['tracker'] })
    expect(await waiting()).toEqual([])
    const add = { action: 'add', type: 'tracked item', id, text: 'Hi' }
    await expect(asAgent('comment_edit', add)).rejects.toThrow(/turned off/)
  })

  it('does not let an agent ask again for what the owner has settled or withdrawn', async () => {
    const id = await track()
    const { comments } = await comment('tracked item', id, 'Cancel it')
    const chosen = { comments: [comments[0]!.id] }
    const only = /Only the owner/
    const { activityId } = await asAgent('comment_edit', { action: 'done', ...chosen })
    await expect(asAgent('comment_edit', { action: 'reopen', ...chosen })).rejects.toThrow(only)
    await expect(asAgent('undo', { activityId })).rejects.toThrow(only)
    await ok('comment_edit', { action: 'reopen', ...chosen })
    const removed = await ok<Saved>('comment_edit', { action: 'delete', ...chosen })
    const restore = { type: 'comment', id: comments[0]!.id }
    await expect(asAgent('trash_restore', restore)).rejects.toThrow(only)
    await expect(asAgent('undo', { activityId: removed.activityId })).rejects.toThrow(only)
    expect(await waiting()).toEqual([])
    await ok('trash_restore', restore)
    expect(await waiting()).toHaveLength(1)
  })
})
