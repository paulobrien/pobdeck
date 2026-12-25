import { MAX_OPEN } from './limits.js'
import { useState } from 'react'
import { ErrorMessage } from '../../app/action.js'
import { useDeck } from '../../app/deck.js'
import { ViewLinks } from '../../app/filter-group.js'
import { PageHeader } from '../../app/page-header.js'
import { t, type Message } from '../../app/language.js'
import { Board } from './board.js'
import { SetupDialog } from './setup-dialog.js'
import { AddTask, TaskItems, useTaskEditor } from './task-items.js'
import { TaskResult } from './task-result.js'
import { useTasks, type Task } from './tasks.js'

const DONE_SHOWN = 20
const VIEWS = [
  ['', 'List'],
  ['board', 'Board'],
] as const

export function TasksScreen({ path }: { path: string }) {
  const { today } = useDeck()
  const [chosen, setChosen] = useState('')
  const [settingUp, setSettingUp] = useState(false)
  const open = useTasks({ limit: MAX_OPEN })
  const category = open.data?.categories.some(({ id }) => id === chosen) ? chosen : null
  const done = useTasks({
    status: 'done',
    limit: DONE_SHOWN,
    ...(category !== null && { category }),
  })
  const { edit, dialog } = useTaskEditor(open.data)
  const error = <ErrorMessage error={open.error ?? done.error} />
  if (!open.data || !done.data) return error

  const { columns, categories } = open.data
  const tasks = open.data.tasks.filter((task) => category === null || task.category === category)

  return (
    <>
      {error}
      <PageHeader title={t('Tasks')}>
        <ViewLinks
          label={t('Task views')}
          current={path === 'board' ? 'board' : ''}
          views={VIEWS.map(([id, label]) => ({
            id,
            label: t(label),
            href: id ? `#/tasks/${id}` : '#/tasks',
          }))}
        />
        {categories.length > 0 && (
          <select
            className="pds-input deck-filter"
            aria-label={t('Category')}
            value={category ?? ''}
            onChange={(event) => setChosen(event.target.value)}
          >
            <option value="">{t('All categories')}</option>
            {categories.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          onClick={() => setSettingUp(true)}
        >
          {t('Columns and categories')}
        </button>
      </PageHeader>
      {path === 'board' ? (
        <Board
          columns={columns}
          categories={categories}
          tasks={[...tasks, ...done.data.tasks]}
          category={category}
          edit={edit}
        />
      ) : (
        <div className="pds-card pds-card-lg grid gap-6">
          <AddTask label={t('New task')} start={{ category }} categories={categories} />
          {tasks.length === 0 && <p className="pds-hint">{t('Nothing to do.')}</p>}
          {groupByDate(tasks, today).map(([title, group]) => (
            <section key={title} className="grid gap-3">
              <h2 className="pds-card-title">{t(title)}</h2>
              <TaskItems tasks={group} categories={categories} edit={edit} />
            </section>
          ))}
          {done.data.tasks.length > 0 && (
            <details>
              <summary className="deck-summary">{t('Recently done')}</summary>
              <div className="pt-3">
                <TaskItems tasks={done.data.tasks} categories={categories} edit={edit} />
              </div>
            </details>
          )}
        </div>
      )}
      {settingUp && (
        <SetupDialog
          columns={columns}
          categories={categories}
          onClose={() => setSettingUp(false)}
        />
      )}
      {dialog}
      {path !== '' && path !== 'board' && (
        <TaskResult key={path} id={path} onClose={() => (window.location.hash = '#/tasks')} />
      )}
    </>
  )
}

function groupByDate(tasks: Task[], today: string): [Message, Task[]][] {
  const dated = tasks.filter(({ due }) => due !== null).sort((a, b) => a.due!.localeCompare(b.due!))
  const groups: [Message, Task[]][] = [
    ['Overdue', dated.filter(({ due }) => due! < today)],
    ['Today', dated.filter(({ due }) => due === today)],
    ['Coming up', dated.filter(({ due }) => due! > today)],
    ['No date', tasks.filter(({ due }) => due === null)],
  ]
  return groups.filter(([, group]) => group.length > 0)
}
