import { MAX_OPEN } from './limits.js'
import { Columns3, Rows3, Settings2 } from 'lucide-react'
import { useState } from 'react'
import { BesidePanel } from '../../app/detail-panel.js'
import { ErrorMessage } from '../../app/action.js'
import { useDeck } from '../../app/deck.js'
import { ViewSegments } from '../../app/filter-group.js'
import { PageHeader } from '../../app/page-header.js'
import { t, type Message } from '../../app/language.js'
import { Board } from './board.js'
import { SetupDialog } from './setup-dialog.js'
import { AddTask, TaskRows, useTaskEditor } from './task-items.js'
import { TaskResult } from './task-result.js'
import { useTasks, type Task } from './tasks.js'

const DONE_SHOWN = 20
const VIEWS = [
  ['', 'List', Rows3],
  ['board', 'Board', Columns3],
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
  const { edit, dialog, panel, current } = useTaskEditor(open.data, [
    ...(open.data?.tasks ?? []),
    ...(done.data?.tasks ?? []),
  ])
  const error = <ErrorMessage error={open.error ?? done.error} />
  if (!open.data || !done.data) return error

  const { columns, categories, counts } = open.data
  const tasks = open.data.tasks.filter((task) => category === null || task.category === category)

  return (
    <>
      {error}
      <PageHeader
        title={t('Tasks')}
        description={[
          t('{count} open', { count: counts.open }),
          ...(counts.overdue > 0 ? [t('{count} overdue', { count: counts.overdue })] : []),
        ].join(' · ')}
      >
        <ViewSegments
          label={t('Task views')}
          current={path === 'board' ? 'board' : ''}
          views={VIEWS.map(([id, label, Icon]) => ({
            id,
            label: t(label),
            icon: <Icon aria-hidden="true" />,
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
          className="pds-button pds-icon-button"
          aria-label={t('Columns and categories')}
          title={t('Columns and categories')}
          onClick={() => setSettingUp(true)}
        >
          <Settings2 aria-hidden="true" />
        </button>
      </PageHeader>
      <BesidePanel panel={panel}>
        {path === 'board' ? (
          <Board
            columns={columns}
            categories={categories}
            tasks={[...tasks, ...done.data.tasks]}
            category={category}
            edit={edit}
          />
        ) : (
          <div className="pds-card pds-card-lg deck-task-list">
            <AddTask label={t('New task')} start={{ category }} categories={categories} />
            {tasks.length === 0 && <p className="pds-hint">{t('Nothing to do.')}</p>}
            {tasks.length > 0 && (
              <div aria-hidden="true" className="deck-task-row deck-task-head pds-hint">
                <span>{t('Task')}</span>
                <div className="deck-task-facts">
                  <span>{t('Due')}</span>
                  <span>{t('Category')}</span>
                  <span>{t('Column')}</span>
                </div>
              </div>
            )}
            {groupByDate(tasks, today).map(([title, group]) => (
              <section key={title}>
                <h2 className="pds-label deck-task-group">
                  {t(title)} <span className="pds-hint">{group.length}</span>
                </h2>
                <TaskRows
                  tasks={group}
                  columns={columns}
                  categories={categories}
                  current={current}
                  edit={edit}
                />
              </section>
            ))}
            {done.data.tasks.length > 0 && (
              <details>
                <summary className="deck-summary">{t('Recently done')}</summary>
                <div className="pt-3">
                  <TaskRows
                    tasks={done.data.tasks}
                    columns={columns}
                    categories={categories}
                    current={current}
                    edit={edit}
                  />
                </div>
              </details>
            )}
          </div>
        )}
      </BesidePanel>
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
