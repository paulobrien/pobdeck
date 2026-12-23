import { locale, t } from './language.js'

/** Part of a date, such as its weekday, in the words of the page's language. */
export const datePart = (date: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(locale(), { ...options, timeZone: 'UTC' })

export const describeTime = (time: string) =>
  new Date(`1970-01-01T${time}`).toLocaleTimeString(locale(), { timeStyle: 'short' })

export const describeTimes = (time: string, endTime = '') =>
  time === ''
    ? t('All day')
    : endTime === '' || endTime === time
      ? describeTime(time)
      : t('{start} to {end}', { start: describeTime(time), end: describeTime(endTime) })
