import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { Comments } from '../../app/comments.js'
import { useDeck } from '../../app/deck.js'
import { DetailPanel } from '../../app/detail-panel.js'
import { Dialog } from '../../app/dialog.js'
import { MarkdownInput } from '../../app/markdown-input.js'
import { Field } from '../../app/fields.js'
import { t } from '../../app/language.js'
import { RepeatFields } from '../../app/repeat-fields.js'
import {
  PRIORITIES,
  updateTask,
  type Category,
  type Column,
  type Priority,
  type Subtask,
  type Task,
} from './tasks.js'

const values = ({ title, notes, column, category, due, priority, subtasks, repeat }: Task) => ({
  title,
  notes,
  column,
  category,
  due,
  priority,
  subtasks,
  repeat: repeat && { every: repeat.every, unit: repeat.unit, weekdays: repeat.weekdays },
})
type Values = ReturnType<typeof values>
const changes = (before: Values, after: Values) =>
  Object.fromEntries(
    Object.entries(after).filter(
      ([name, value]) => JSON.stringify(value) !== JSON.stringify(before[name as keyof Values]),
    ),
  )

export function TaskDialog({
  task: opened,
  columns,
  categories,
  onClose,
}: {
  task: Task
  columns: Column[]
  categories: Category[]
  onClose: () => void
}) {
  // The version being edited stays fixed, so a change made meanwhile is noticed when saving.
  const [task] = useState(opened)
  const before = values(task)
  const [form, setForm] = useState<Values>(before)
  /** A step typed but not added with its button. Saving adds it. */
  const [step, setStep] = useState('')
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const set = (changed: Partial<Values>) => setForm({ ...form, ...changed })

  // Only what changed, so that saving a title does not restart a repeat or move the task.
  const wanted = { ...form, subtasks: withStep(form.subtasks, step) }
  const changed = changes(before, wanted)

  const finish = (action: () => Promise<unknown>, close: () => void) =>
    run(async () => {
      await action()
      await refresh()
      close()
    })
  function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    if (Object.keys(changed).length === 0) close()
    else void finish(() => updateTask(task, changed), close)
  }

  return (
    <Dialog title={t('Edit task')} onClose={onClose}>
      {(close) => (
        <>
          <form onSubmit={(event) => submit(event, close)} className="grid gap-4">
            <TaskFields
              form={form}
              set={set}
              columns={columns}
              categories={categories}
              done={task.done}
              step={step}
              setStep={setStep}
            />
            <ErrorMessage error={error} />
            <div className="flex gap-2">
              <button type="submit" className="pds-button pds-button-primary" disabled={busy}>
                {t(busy ? 'Saving…' : 'Save')}
              </button>
              <button
                type="button"
                className="pds-button"
                disabled={busy}
                onClick={() =>
                  void finish(
                    () =>
                      runCommand('tasks_delete', {
                        tasks: [{ id: task.id, version: task.version }],
                      }),
                    close,
                  )
                }
              >
                {t('Delete')}
              </button>
            </div>
          </form>
          <Comments type="task" id={task.id} />
        </>
      )}
    </Dialog>
  )
}

/** The boxes for a task, in a dialog or a panel. */
function TaskFields({
  form,
  set,
  columns,
  categories,
  done,
  step,
  setStep,
}: {
  form: Values
  set: (changed: Partial<Values>) => void
  columns: Column[]
  categories: Category[]
  done: boolean
  step: string
  setStep: (step: string) => void
}) {
  return (
    <>
      <Field label={t('Title')}>
        {(id) => (
          <input
            id={id}
            className="pds-input"
            required
            maxLength={200}
            value={form.title}
            onChange={(event) => set({ title: event.target.value })}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Due')}>
          {(id) => (
            <input
              id={id}
              type="date"
              className="pds-input"
              value={form.due ?? ''}
              onChange={(event) => {
                const due = event.target.value || null
                // A repeat counts from the date, so it stops without one.
                set(due ? { due } : { due, repeat: null })
              }}
            />
          )}
        </Field>
        <Field label={t('Priority')}>
          {(id) => (
            <select
              id={id}
              className="pds-input"
              value={form.priority}
              onChange={(event) => set({ priority: event.target.value as Priority })}
            >
              {(Object.keys(PRIORITIES) as Priority[]).map((value) => (
                <option key={value} value={value}>
                  {t(PRIORITIES[value])}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('Column')}>
          {(id) => (
            <select
              id={id}
              className="pds-input"
              value={form.column}
              onChange={(event) => set({ column: event.target.value })}
            >
              {columns.map(({ id: value, name }) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t('Category')}>
          {(id) => (
            <select
              id={id}
              className="pds-input"
              value={form.category ?? ''}
              onChange={(event) => set({ category: event.target.value || null })}
            >
              <option value="">{t('None|category')}</option>
              {categories.map(({ id: value, name }) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      {!done && <RepeatFields repeat={form.repeat} onChange={(repeat) => set({ repeat })} />}
      <Field label={t('Notes')}>
        {(id) => (
          <MarkdownInput
            id={id}
            rows={4}
            maxLength={4000}
            value={form.notes}
            onChange={(notes) => set({ notes })}
            startWithPreview
          />
        )}
      </Field>
      <Subtasks
        subtasks={form.subtasks}
        onChange={(subtasks) => set({ subtasks })}
        text={step}
        setText={setStep}
      />
    </>
  )
}

const same = (one: Values, other: Values) => JSON.stringify(one) === JSON.stringify(other)
const TYPED = 'textarea, input:not([type="checkbox"])'

/** A task beside the list of them. What changes in it saves by itself. */
export function TaskPanel({
  task,
  columns,
  categories,
  onClose,
}: {
  task: Task
  columns: Column[]
  categories: Category[]
  onClose: () => void
}) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const [form, setForm] = useState<Values>(() => values(task))
  const [step, setStep] = useState('')
  /** What the deck has, as far as this panel knows, and what is in the boxes. */
  const now = useRef({ version: task.version, saved: form, form, step })
  const queue = useRef(Promise.resolve())
  const change = (form: Values) => {
    now.current.form = form
    setForm(form)
  }
  const { id } = task

  const save = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const { version, saved, form } = now.current
      const isWhole = form.title.trim() && form.subtasks.every(({ text }) => text.trim())
      if (!isWhole || same(form, saved)) return
      await run(async () => {
        const { tasks } = (await updateTask({ id, version }, changes(saved, form))) as {
          tasks: Task[]
        }
        Object.assign(now.current, { version: tasks[0]!.version, saved: form })
        await refresh()
      })
    })
    return queue.current
  }, [id, run, refresh])

  // Someone else changed it, or it was ticked in the list. What is half typed here is kept.
  useEffect(() => {
    const { version, saved, form } = now.current
    if (task.version <= version || !same(form, saved)) return
    Object.assign(now.current, { version: task.version, saved: values(task) })
    change(values(task))
  }, [task])

  // A choice saves at once, and words when the box is left.
  useEffect(() => {
    const isTyping = document.activeElement?.matches(TYPED)
    const timer = setTimeout(() => void save(), isTyping ? 3000 : 300)
    return () => clearTimeout(timer)
  }, [form, save])
  const last = useRef(save)
  useEffect(() => {
    last.current = save
    now.current.step = step
  }, [save, step])
  useEffect(
    () => () => {
      const { form, step } = now.current
      now.current.form = { ...form, subtasks: withStep(form.subtasks, step) }
      void last.current()
    },
    [],
  )

  /** The boxes are saved first, so that this has the last version. */
  const finish = async (action: (version: number) => Promise<unknown>) => {
    await save()
    await run(async () => {
      await action(now.current.version)
      now.current.saved = now.current.form
      now.current.step = ''
      await refresh()
      onClose()
    })
  }
  return (
    <DetailPanel title={t('Task')} onClose={onClose}>
      <form
        className="grid gap-4"
        onBlur={() => void save()}
        onSubmit={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement) void save()
        }}
      >
        <TaskFields
          form={form}
          set={(changed) => change({ ...now.current.form, ...changed })}
          columns={columns}
          categories={categories}
          done={task.done}
          step={step}
          setStep={setStep}
        />
      </form>
      <ErrorMessage error={error} />
      <p className="pds-hint">
        {t(form.title.trim() ? 'Changes save by themselves.' : 'A task needs a title.')}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="pds-button pds-button-primary"
          disabled={busy}
          onClick={() =>
            void finish((version) => updateTask({ id, version }, { done: !task.done }))
          }
        >
          {t(task.done ? 'Not done after all' : 'Mark as done')}
        </button>
        <button
          type="button"
          className="pds-button"
          disabled={busy}
          onClick={() =>
            void finish((version) => runCommand('tasks_delete', { tasks: [{ id, version }] }))
          }
        >
          {t('Delete')}
        </button>
      </div>
      <Comments type="task" id={id} />
    </DetailPanel>
  )
}

const withStep = (subtasks: Subtask[], text: string) =>
  text.trim() ? [...subtasks, { text: text.trim(), done: false }] : subtasks

function Subtasks({
  subtasks,
  onChange,
  text,
  setText,
}: {
  subtasks: Subtask[]
  onChange: (subtasks: Subtask[]) => void
  text: string
  setText: (text: string) => void
}) {
  const add = () => {
    onChange(withStep(subtasks, text))
    setText('')
  }

  return (
    <fieldset className="grid gap-2">
      <legend className="pds-label mb-2">{t('Steps')}</legend>
      {subtasks.map((subtask, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            type="checkbox"
            className="deck-checkbox"
            aria-label={t('Done: {title}', { title: subtask.text })}
            checked={subtask.done}
            onChange={(event) =>
              onChange(subtasks.with(index, { ...subtask, done: event.target.checked }))
            }
          />
          <input
            className="pds-input"
            aria-label={t('Step {number}', { number: index + 1 })}
            required
            maxLength={200}
            value={subtask.text}
            onChange={(event) =>
              onChange(subtasks.with(index, { ...subtask, text: event.target.value }))
            }
          />
          <button
            type="button"
            className="pds-button pds-button-sm"
            aria-label={t('Remove step {number}', { number: index + 1 })}
            onClick={() => onChange(subtasks.toSpliced(index, 1))}
          >
            {t('Remove')}
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <input
          className="pds-input"
          aria-label={t('New step')}
          placeholder={t('New step')}
          maxLength={200}
          value={text}
          onChange={(event) => setText(event.target.value)}
          // Enter adds the step instead of saving the whole task.
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            add()
          }}
        />
        <button
          type="button"
          className="pds-button pds-button-outline"
          disabled={!text.trim() || subtasks.length >= 100}
          onClick={add}
        >
          {t('Add')}
        </button>
      </div>
    </fieldset>
  )
}
