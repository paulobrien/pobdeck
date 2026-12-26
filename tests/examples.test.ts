import { describe, expect, it } from 'vitest'
import { EXAMPLE_WORDS } from '../src/shared/examples.js'
import { withoutNote } from '../src/shared/language.js'
import { settle } from '../src/shared/grid.js'
import { widgetTypes } from '../src/worker/registry.js'
import { command, countSaved, ok, refused, testEnv } from './helpers.js'

const words = EXAMPLE_WORDS.map(withoutNote)
const read = () => ok<any>('deck_overview', {})
const fill = () => ok<{ activityId: string }>('examples_add', { words })
const clear = () => ok<any>('dashboard_edit', { action: 'clear_examples' })
const idsOf = (deck: any): string[] => deck.dashboards[0].widgets.map(({ id }: any) => id)

describe('a new deck', () => {
  it('is filled once, as one change', async () => {
    expect((await read()).examples).toBe('waiting')
    await fill()
    const deck = await read()
    expect(deck.examples).toBe('here')
    expect(deck.modules.tasks).toBeDefined()
    expect(deck.modules.habits.dueToday).toMatchObject([{ streak: 9 }, { done: true }])
    const { activity } = await ok<any>('activity_list', {})
    expect(activity).toHaveLength(1)
    expect(activity[0]).toMatchObject({ by: { name: 'BotDeck' }, canUndo: true })
    await refused('examples_add', { words }, 409, /never been used/)
  })

  it('shows many kinds of widget, laid out without gaps or overlaps', async () => {
    await fill()
    const [{ widgets }] = (await read()).dashboards
    const types = new Set(widgets.map(({ type }: any) => type))
    expect(types.size).toBeGreaterThanOrEqual(14)
    expect(widgetTypes.map(({ type }) => type)).toEqual(expect.arrayContaining([...types]))
    const boxes = widgets.map(({ id, position }: any) => ({ id, ...position }))
    expect(settle(boxes)).toEqual(boxes)
  })

  it('is in the words it is given', async () => {
    await ok('examples_add', { words: words.map((word) => `Le ${word}`) })
    const deck = await read()
    expect(deck.dashboards[0].name).toBe('Le Home')
    const { columns, tasks } = await ok<any>('tasks_list', {})
    expect(columns.map(({ name }: any) => name)).toEqual(['Le To do', 'Le Doing', 'Le Done'])
    for (const { title } of tasks) expect(title).toMatch(/^Le /)
  })

  it('refuses the wrong number of words', () =>
    refused('examples_add', { words: words.slice(1) }, 400, /./))

  it('is filled once when two windows ask together', async () => {
    const answers = await Promise.all([
      command('examples_add', { words }),
      command('examples_add', { words }),
    ])
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409])
    expect((await ok<any>('activity_list', {})).activity).toHaveLength(1)
  })
})

describe('a deck in use', () => {
  it('never gets examples, even if everything on it has been deleted', async () => {
    const { tasks } = await ok<any>('tasks_add', { tasks: [{ title: 'Mine' }] })
    await ok('tasks_delete', { tasks: [{ id: tasks[0].id, version: 1 }] })
    expect((await read()).examples).toBe('none')
    const saved = await countSaved()
    await refused('examples_add', { words }, 409, /never been used/)
    expect(await countSaved()).toBe(saved)
    await refused('dashboard_edit', { action: 'clear_examples' }, 409, /no examples/)
  })
})

describe('clearing the examples', () => {
  it('keeps what is the owner’s, and the starter widgets', async () => {
    await fill()
    await ok('tasks_add', { tasks: [{ title: 'Mine' }] })
    const { cleared } = await clear()
    expect(cleared).toBeGreaterThan(20)
    const deck = await read()
    expect(deck.examples).toBe('none')
    expect(idsOf(deck).sort()).toEqual([
      'starter-calendar',
      'starter-capture',
      'starter-guide',
      'starter-habits',
      'starter-notes',
      'starter-tasks',
    ])
    expect((await ok<any>('tasks_list', {})).tasks).toMatchObject([{ title: 'Mine' }])
    expect(deck.modules.habits.dueToday).toEqual([])
    expect(deck.trashCount).toBe(cleared)
  })

  it('works after some have been changed, and can be undone', async () => {
    await fill()
    await ok('tasks_update', { tasks: [{ id: 'example-dentist', version: 1, done: true }] })
    await ok('habits_check_in', { checkIns: [{ habit: 'example-walk', count: 1 }] })
    const before = idsOf(await read())
    const { activityId } = await clear()
    await ok('undo', { activityId })
    const deck = await read()
    expect(deck.examples).toBe('here')
    expect(idsOf(deck)).toEqual(before)
    expect(deck.trashCount).toBe(0)
  })

  it('leaves nothing out when the first change is undone', async () => {
    const { activityId } = await fill()
    await ok('undo', { activityId })
    const deck = await read()
    expect(deck.examples).toBe('none')
    expect(
      await testEnv.DB.prepare('SELECT COUNT(*) AS n FROM tasks WHERE deleted_at IS NULL').first(
        'n',
      ),
    ).toBe(0)
  })
})
