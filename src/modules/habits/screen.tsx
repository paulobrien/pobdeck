import { useState } from 'react'
import { ErrorMessage } from '../../app/action.js'
import { Comments } from '../../app/comments.js'
import { Empty } from '../../app/empty.js'
import { plural, t } from '../../app/language.js'
import { PageHeader } from '../../app/page-header.js'
import { HabitDialog } from './habit-dialog.js'
import { HabitMenu, HabitTable } from './habit-table.js'
import { describeLength, describeSchedule, formatDate, useHabits, type Habit } from './habits.js'
import { Heatmap } from './heatmap.js'

const WEEKS = 53

export function HabitsScreen() {
  const { data, error } = useHabits({ days: WEEKS * 7 })
  const [editing, setEditing] = useState<Habit | 'new' | null>(null)
  const [chosen, setChosen] = useState('')
  if (!data) return <ErrorMessage error={error} />

  const { habits, today } = data
  const following = habits.filter((habit) => !habit.established)
  const established = habits.filter((habit) => habit.established)
  const current =
    habits.find(({ id }) => id === chosen) ?? following[0] ?? established[0] ?? undefined
  const doneToday = habits.filter((habit) => habit.today > 0).length
  const table = {
    all: habits,
    today,
    current: current?.id ?? '',
    choose: setChosen,
    edit: setEditing,
  }

  return (
    <>
      <PageHeader
        title={t('Habits')}
        description={doneToday > 0 && plural(doneToday, '{count} done today', '{count} done today')}
      >
        <button
          type="button"
          className="pds-button pds-button-primary"
          onClick={() => setEditing('new')}
        >
          {t('Add habit')}
        </button>
      </PageHeader>
      <ErrorMessage error={error} />
      {habits.length === 0 && (
        <Empty title={t('No habits yet')}>{t('Add one here, or ask an agent to.')}</Empty>
      )}
      {following.length > 0 && (
        <div className="pds-card deck-habits-card">
          <HabitTable label={t('Habits')} habits={following} {...table} />
        </div>
      )}
      {established.length > 0 && (
        <section className="pds-card deck-habits-card" aria-labelledby="habits-established">
          <div className="deck-habits-about">
            <h2 id="habits-established" className="pds-card-title">
              {t('Established|habits')}
            </h2>
            <p className="pds-hint">{t('Each is checked every two weeks.')}</p>
          </div>
          <HabitTable label={t('Established|habits')} habits={established} {...table} />
        </section>
      )}
      {current && (
        <section className="pds-card pds-card-lg grid gap-4" aria-labelledby="habit-year">
          <header className="flex items-start justify-between gap-2">
            <div className="grid min-w-0 gap-1">
              <h2 id="habit-year" className="pds-card-title break-words" aria-live="polite">
                {t('{name}, the last year', { name: current.name })}
              </h2>
              <p className="pds-hint">
                {[
                  describeSchedule(current),
                  current.established &&
                    t('Established {date}', { date: formatDate(current.established.since) }),
                  t('Best in the last year: {length}', {
                    length: describeLength(current.bestStreak, current.every),
                  }),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <HabitMenu
              habit={current}
              all={habits}
              among={current.established ? established : following}
              edit={setEditing}
            />
          </header>
          <Heatmap key={current.id} habit={current} today={today} weeks={WEEKS} />
          <Comments type="habit" id={current.id} />
        </section>
      )}
      {editing && (
        <HabitDialog
          habit={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}
