import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { useHasPanel } from '../../app/detail-panel.js'
import { runCommand } from '../../app/api.js'
import { WaitingComments } from '../../app/comments.js'
import { useDeck } from '../../app/deck.js'
import { ColourLabel } from '../../app/fields.js'
import { describeDate } from '../../app/format.js'
import { plural, t } from '../../app/language.js'
import { addRecent } from '../../app/recent.js'
import { useRemembered } from '../../app/remembered.js'
import { TaskDialog, TaskPanel } from './task-dialog.js'
import {
  describeRepeat,
  LEVELS,
  updateTask,
  type Category,
  type Column,
  type NewTask,
  type Task,
  type TaskList,
} from './tasks.js'

/** Opens one task at a time for editing, from any list of them. */
export function useTaskEditor(
  data: Pick<TaskList, 'columns' | 'categories'> | null,
  /** The tasks on a page with room for a panel at its side. */
  beside?: Task[],
) {
  const hasPanel = useHasPanel() && beside !== undefined
  const [task, setTask] = useState<Task | null>(null)
  const panel = hasPanel && task && data && (
    <TaskPanel
      key={task.id}
      task={beside.find(({ id }) => id === task.id) ?? task}
      columns={data.columns}
      categories={data.categories}
      onClose={() => setTask(null)}
    />
  )
  const dialog = !hasPanel && task && data && (
    <TaskDialog
      task={task}
      columns={data.columns}
      categories={data.categories}
      onClose={() => setTask(null)}
    />
  )
  const edit = (task: Task) => {
    addRecent({ type: 'task', ...task })
    setTask(task)
  }
  return { edit, dialog, panel, current: task?.id ?? null }
}

/** A tick box that finishes a task, or brings it back. */
function useTick(task: Task) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const tick = (done: boolean) =>
    run(async () => {
      await updateTask(task, { done })
      await refresh()
    })
  const box = (
    <input
      type="checkbox"
      className="deck-checkbox"
      aria-label={t('Done: {title}', { title: task.title })}
      checked={task.done}
      disabled={busy}
      onChange={(event) => void tick(event.target.checked)}
    />
  )
  return { error, box }
}

/** What only some tasks have. */
function Extras({ task }: { task: Task }) {
  const done = task.subtasks.filter(({ done }) => done).length
  return (
    <>
      {task.priority !== 'none' && <span>{t(LEVELS[task.priority])}</span>}
      {task.repeat && <span>{describeRepeat(task.repeat)}</span>}
      {task.subtasks.length > 0 && (
        <span>
          {plural(task.subtasks.length, '{done} of {count} step', '{done} of {count} steps', {
            done,
          })}
        </span>
      )}
      <WaitingComments type="task" id={task.id} />
    </>
  )
}

/** Tasks one to a line, with their details in columns where there is room. */
export function TaskRows({
  tasks,
  columns,
  categories,
  current,
  edit,
}: {
  tasks: Task[]
  columns: Column[]
  categories: Category[]
  /** The id of the one open beside the list. */
  current: string | null
  edit: (task: Task) => void
}) {
  return (
    <ul className="deck-task-rows">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          columns={columns}
          categories={categories}
          current={task.id === current}
          edit={edit}
        />
      ))}
    </ul>
  )
}

function TaskRow({
  task,
  columns,
  categories,
  current,
  edit,
}: {
  task: Task
  columns: Column[]
  categories: Category[]
  current: boolean
  edit: (task: Task) => void
}) {
  const { today } = useDeck()
  const { error, box } = useTick(task)
  const category = categories.find(({ id }) => id === task.category)
  const isLate = !task.done && task.due !== null && task.due < today
  return (
    <li className="deck-task-row" data-current={current || undefined}>
      {box}
      <div className="deck-task-name">
        <button
          type="button"
          className={task.done ? 'deck-task-title line-through' : 'deck-task-title'}
          aria-current={current || undefined}
          onClick={() => edit(task)}
        >
          {task.title}
        </button>
        <span className="pds-hint flex flex-wrap gap-x-3 empty:hidden">
          <Extras task={task} />
        </span>
      </div>
      <div className="deck-task-facts">
        <span className={isLate ? 'deck-overdue' : undefined}>
          {task.due && describeDate(task.due, today)}
        </span>
        <span>
          {category && <ColourLabel colour={category.colour}>{category.name}</ColourLabel>}
        </span>
        <span>{!task.done && columnName(columns, task.column)}</span>
      </div>
      <ErrorMessage error={error} />
    </li>
  )
}

/** A task's tick box, title and details. `children` go at the end of the row. */
export function TaskItem({
  task,
  categories,
  edit,
  children,
}: {
  task: Task
  categories: Category[]
  edit: (task: Task) => void
  children?: ReactNode
}) {
  const { today } = useDeck()
  const { error, box } = useTick(task)
  const category = categories.find(({ id }) => id === task.category)

  return (
    <div className="grid gap-1">
      <div className="flex items-start gap-2">
        {box}
        <div className="grid min-w-0 flex-1 gap-1">
          <button
            type="button"
            className={task.done ? 'deck-task-title line-through' : 'deck-task-title'}
            onClick={() => edit(task)}
          >
            {task.title}
          </button>
          <p className="pds-hint flex flex-wrap gap-x-3 gap-y-1 empty:hidden">
            {task.due && (
              <span className={!task.done && task.due < today ? 'deck-overdue' : undefined}>
                {!task.done && task.due < today
                  ? t('Overdue: {date}', { date: describeDate(task.due, today) })
                  : describeDate(task.due, today)}
              </span>
            )}
            <Extras task={task} />
            {category && <ColourLabel colour={category.colour}>{category.name}</ColourLabel>}
          </p>
        </div>
        {children}
      </div>
      <ErrorMessage error={error} />
    </div>
  )
}

export function TaskItems({
  tasks,
  categories,
  edit,
}: {
  tasks: Task[]
  categories: Category[]
  edit: (task: Task) => void
}) {
  return (
    <ul className="grid gap-3">
      {tasks.map((task) => (
        <li key={task.id}>
          <TaskItem task={task} categories={categories} edit={edit} />
        </li>
      ))}
    </ul>
  )
}

/** A box to add a task. It asks for a category unless `start` already gives one. */
export function AddTask({
  label,
  start,
  categories,
}: {
  label: string
  start: NewTask
  categories: Category[]
}) {
  const id = useId()
  const { refresh } = useDeck()
  const [title, setTitle] = useState('')
  // Kept after adding and for the next visit, as the next task often goes in the same one.
  const [chosen, setChosen] = useRemembered('tasks-category', '')
  const asks = !start.category && categories.length > 0
  // One deleted meanwhile no longer counts.
  const picked = categories.some((category) => category.id === chosen) ? chosen : ''
  const { busy, error, run } = useAction()

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      await runCommand('tasks_add', {
        tasks: [{ title, ...start, ...(asks && { category: picked || null }) }],
      })
      setTitle((now) => (now === title ? '' : now))
      await refresh()
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-2">
      <div className={asks ? 'flex flex-wrap gap-2' : 'flex gap-2'}>
        <input
          id={id}
          className={asks ? 'pds-input deck-add-title' : 'pds-input'}
          aria-label={label}
          placeholder={label}
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <div className={asks ? 'deck-add-end' : 'contents'}>
          {asks && (
            <select
              className="pds-input"
              aria-label={t('Category')}
              value={picked}
              onChange={(event) => setChosen(event.target.value)}
            >
              <option value="">{t('No category')}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="submit"
            className="pds-button pds-button-primary"
            disabled={busy || !title.trim()}
          >
            {t('Add')}
          </button>
        </div>
      </div>
      <ErrorMessage error={error} />
    </form>
  )
}

export const columnName = (columns: Column[], id: string) =>
  columns.find((column) => column.id === id)?.name
