import { t } from '../../app/language.js'
import { Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { useDeck } from '../../app/deck.js'
import {
  answerCheck,
  checkIn,
  dailyGoal,
  describeStreak,
  formatDate,
  type Habit,
} from './habits.js'

export function useCheckIn(habit: Habit) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const save = (send: () => Promise<unknown>) =>
    void run(async () => {
      await send()
      await refresh()
    })
  return {
    busy,
    error,
    set: (date: string, count: number) => save(() => checkIn(habit, date, count)),
    answer: (onTrack: boolean) =>
      void run(async () => {
        await answerCheck(habit, onTrack)
        await refresh()
        // The buttons have gone, so the keyboard goes to the habit, wherever it is listed now.
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>(`[data-habit="${habit.id}"]`)?.focus(),
        )
      }),
  }
}

/** Asks whether an established habit is still kept. */
function HabitCheck({ habit, name }: { habit: Habit; name: ReactNode }) {
  const { busy, error, answer } = useCheckIn(habit)
  return (
    <div className="grid gap-2" role="group" aria-label={habit.name}>
      <div className="grid gap-1">
        {name}
        <p className="pds-hint">{t('Still on track?')}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          disabled={busy}
          onClick={() => answer(true)}
        >
          {t('On track')}
        </button>
        <button
          type="button"
          className="pds-button pds-button-sm"
          disabled={busy}
          onClick={() => answer(false)}
        >
          {t(habit.every === 'week' ? 'Go back to weekly' : 'Go back to daily')}
        </button>
      </div>
      <ErrorMessage error={error} />
    </div>
  )
}

/** Ticks a habit off for today, counts up to its target, or checks an established one. */
export function HabitToday({
  habit,
  today,
  heading,
}: {
  habit: Habit
  today: string
  /** The level of heading for its name, if that is the title of a card. */
  heading?: 'h2' | 'h3'
}) {
  const Name = heading ?? 'p'
  const name = (
    <Name
      className={heading ? 'pds-card-title break-words' : 'break-words'}
      data-habit={habit.id}
      tabIndex={-1}
    >
      {habit.name}
    </Name>
  )
  return habit.checkDue ? (
    <HabitCheck habit={habit} name={name} />
  ) : (
    <HabitTick habit={habit} today={today} name={name} />
  )
}

function HabitTick({ habit, today, name }: { habit: Habit; today: string; name: ReactNode }) {
  const { busy, error, set } = useCheckIn(habit)
  const counted = dailyGoal(habit) > 1
  const { established } = habit
  // Nothing to tick, except to take back a tick from today.
  const ticks = !established || habit.today > 0
  const status = [
    established &&
      t('Established · next check {date}', { date: formatDate(established.nextCheck) }),
    ticks && counted && t('{done} of {target}', { done: habit.today, target: habit.target }),
    !established &&
      habit.every === 'week' &&
      t('{done} of {target} this week', { done: habit.progress, target: habit.target }),
    !established && habit.streak > 0 && describeStreak(habit),
  ].filter(Boolean)

  return (
    <div className="grid gap-1">
      <div className="flex items-start gap-2">
        {ticks && !counted && (
          <input
            type="checkbox"
            className="deck-checkbox"
            aria-label={t('Done today: {name}', { name: habit.name })}
            checked={habit.today > 0}
            disabled={busy}
            onChange={(event) => set(today, event.target.checked ? 1 : 0)}
          />
        )}
        <div className="grid min-w-0 flex-1 gap-1">
          {name}
          <p className="pds-hint empty:hidden">{status.join(' · ')}</p>
        </div>
        {ticks && counted && (
          <div className="flex gap-1">
            <button
              type="button"
              className="pds-button pds-button-sm pds-button-outline pds-icon-button"
              aria-label={t('One fewer: {name}', { name: habit.name })}
              disabled={busy || habit.today === 0}
              onClick={() => set(today, habit.today - 1)}
            >
              <Minus aria-hidden="true" />
            </button>
            <button
              type="button"
              className="pds-button pds-button-sm pds-button-outline pds-icon-button"
              aria-label={t('One more: {name}', { name: habit.name })}
              disabled={busy}
              onClick={() => set(today, habit.today + 1)}
            >
              <Plus aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <ErrorMessage error={error} />
    </div>
  )
}
