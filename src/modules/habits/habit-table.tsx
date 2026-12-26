import { Ellipsis } from 'lucide-react'
import type { ReactNode } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { WaitingComments } from '../../app/comments.js'
import { useDeck } from '../../app/deck.js'
import { t } from '../../app/language.js'
import { Menu } from '../../app/menu.js'
import { datePart } from '../../app/times.js'
import { useIsPhone, useMedia } from '../../app/window.js'
import { addDays } from '../../shared/dates.js'
import { HabitCheck, HabitCounter, useCheckIn } from './habit-items.js'
import {
  dailyGoal,
  describeLength,
  describeSchedule,
  formatDate,
  isScheduled,
  levelOf,
  type Habit,
} from './habits.js'

export interface HabitActions {
  /** The place of each habit in the whole list. */
  all: Habit[]
  /** The habits it can be moved among. */
  among: Habit[]
  edit: (habit: Habit) => void
}

/** Habits one to a line, with the last days to tick, and how long each has been kept up. */
export function HabitTable({
  label,
  habits,
  today,
  current,
  choose,
  ...actions
}: {
  label: string
  habits: Habit[]
  today: string
  /** The id of the one whose year is shown. */
  current: string
  choose: (id: string) => void
} & Omit<HabitActions, 'among'>) {
  const phone = useIsPhone()
  const roomy = useMedia('(min-width: 80rem)')
  const count = phone ? 5 : roomy ? 14 : 7
  const days = Array.from({ length: count }, (_, index) => addDays(today, index + 1 - count))
  return (
    <table className="deck-habits" aria-label={label}>
      <thead>
        <tr>
          <th scope="col">{t('Habit')}</th>
          {days.map((date) => (
            <th
              key={date}
              scope="col"
              aria-label={formatDate(date)}
              data-today={date === today || undefined}
            >
              {datePart(date, { weekday: 'narrow' })}
              <br />
              {Number(date.slice(8))}
            </th>
          ))}
          {!phone && (
            <>
              <th scope="col">{t('In a row')}</th>
              <th scope="col">{t('Best')}</th>
              <th scope="col">
                <span className="sr-only">{t('Actions')}</span>
              </th>
            </>
          )}
        </tr>
      </thead>
      <tbody>
        {habits.map((habit) => (
          <HabitRow
            key={habit.id}
            habit={habit}
            days={days}
            today={today}
            isCurrent={habit.id === current}
            choose={() => choose(habit.id)}
          >
            {!phone && (
              <>
                <td>{describeLength(habit.streak, habit.every)}</td>
                <td>{describeLength(habit.bestStreak, habit.every)}</td>
                <td>
                  <HabitMenu habit={habit} among={habits} {...actions} />
                </td>
              </>
            )}
          </HabitRow>
        ))}
      </tbody>
    </table>
  )
}

function HabitRow({
  habit,
  days,
  today,
  isCurrent,
  choose,
  children,
}: {
  habit: Habit
  days: string[]
  today: string
  isCurrent: boolean
  choose: () => void
  children: ReactNode
}) {
  const { busy, error, set } = useCheckIn(habit)
  const counts = new Map(habit.checkIns.map(({ date, count }) => [date, count]))
  const { established } = habit
  return (
    <tr data-current={isCurrent || undefined} data-colour={habit.colour}>
      <th scope="row">
        <div className="deck-habit-name">
          <button
            type="button"
            className="deck-task-title"
            data-habit={habit.id}
            aria-current={isCurrent || undefined}
            title={t('Show the last year')}
            onClick={choose}
          >
            {habit.name}
          </button>
          <span className="pds-hint">
            {[
              describeSchedule(habit),
              established &&
                t('Established · next check {date}', { date: formatDate(established.nextCheck) }),
              !established &&
                habit.every === 'week' &&
                t('{done} of {target} this week', { done: habit.progress, target: habit.target }),
            ]
              .filter(Boolean)
              .join(' · ')}{' '}
            <WaitingComments type="habit" id={habit.id} />
          </span>
          {dailyGoal(habit) > 1 && !established && (
            <span className="flex flex-wrap items-center gap-2">
              <HabitCounter habit={habit} today={today} />
              <span className="pds-hint">
                {t('{done} of {target}', { done: habit.today, target: habit.target })}
              </span>
            </span>
          )}
          {habit.checkDue && <HabitCheck habit={habit} />}
          <ErrorMessage error={error} />
        </div>
      </th>
      {days.map((date) => {
        const count = counts.get(date) ?? 0
        const level = levelOf(habit, count)
        return (
          <td key={date}>
            <button
              type="button"
              className="deck-day"
              aria-label={t('{name}, {date}', { name: habit.name, date: formatDate(date) })}
              aria-pressed={level === 2 ? true : level === 1 ? 'mixed' : false}
              disabled={busy}
              onClick={() => set(date, level === 2 ? 0 : dailyGoal(habit))}
            >
              <span
                className="deck-day-mark"
                data-level={level}
                data-off={(level === 0 && !isScheduled(habit, date)) || undefined}
                aria-hidden="true"
              >
                {level === 2 ? '✓' : level === 1 ? count : ''}
              </span>
            </button>
          </td>
        )
      })}
      {children}
    </tr>
  )
}

/** Changes a habit, or its place among the others. */
export function HabitMenu({ habit, all, among, edit }: { habit: Habit } & HabitActions) {
  const { refresh } = useDeck()
  const { error, run } = useAction()
  const place = among.findIndex(({ id }) => id === habit.id)
  const move = (by: -1 | 1) => {
    const next = among[place + by]
    return next
      ? [
          {
            label: t(by < 0 ? 'Move up' : 'Move down'),
            run: () =>
              void run(async () => {
                await runCommand('habits_update', {
                  id: habit.id,
                  version: habit.version,
                  position: all.findIndex(({ id }) => id === next.id),
                })
                await refresh()
              }),
          },
        ]
      : []
  }
  return (
    <>
      <Menu
        label={t('More for {name}', { name: habit.name })}
        className="pds-button pds-button-sm pds-icon-button"
        items={[{ label: t('Edit'), run: () => edit(habit) }, ...move(-1), ...move(1)]}
      >
        <Ellipsis aria-hidden="true" />
      </Menu>
      <ErrorMessage error={error} />
    </>
  )
}
