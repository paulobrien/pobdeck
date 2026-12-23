import { daysBetween } from '../shared/dates.js'
import type { Actor } from './api.js'
import { locale, t } from './language.js'

export const describe = (actor: Actor) =>
  actor.via === 'mcp'
    ? t('{agent}, for {name}', { agent: actor.client ?? t('An agent'), name: actor.name })
    : actor.name

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleString(locale(), { dateStyle: 'medium', timeStyle: 'short' })

const NEAR_DAYS = 6
const format = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(locale(), { ...options, timeZone: 'UTC' })

/** A date as people say it: today, tomorrow, a weekday if it is close, or the day and month. */
export function describeDate(date: string, today: string): string {
  const days = daysBetween(today, date)
  if (days === 0) return t('Today')
  if (days === 1) return t('Tomorrow')
  if (days === -1) return t('Yesterday')
  if (days > 1 && days <= NEAR_DAYS) {
    // It stands alone, and some languages do not give weekdays a capital.
    const day = format(date, { weekday: 'long' })
    return day.charAt(0).toLocaleUpperCase(locale()) + day.slice(1)
  }
  const year = date.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric'
  return format(date, { day: 'numeric', month: 'short', year })
}
