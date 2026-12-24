import type { ReactNode } from 'react'
import { ErrorMessage } from '../../app/action.js'
import { formatTime } from '../../app/format.js'
import { Pill } from '../../app/icons.js'
import { locale, t } from '../../app/language.js'
import type { LabelColour } from '../../shared/colours.js'
import {
  asText,
  findRule,
  isPlainDate,
  toNumber,
  toTime,
  type Json,
  type Rule,
} from '../../shared/live.js'
import { useMinute, type Reply } from './data.js'

export interface Format {
  as:
    | 'auto'
    | 'text'
    | 'number'
    | 'percent'
    | 'fraction'
    | 'currency'
    | 'date'
    | 'time'
    | 'ago'
    | 'yes_no'
  currency: string
  decimals: 'auto' | '0' | '1' | '2' | '3'
  unit: string
  rules: Rule[]
}

const NONE = '–'
const LONGEST = 500
const YES = /^(true|yes|on|1)$/i
const NO = /^(false|no|off|0)$/i

const AGO = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3600],
  ['minute', 60],
] as const

function describeAgo(time: number, now: number): string {
  const seconds = (time - now) / 1000
  const words = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' })
  for (const [unit, size] of AGO) {
    if (Math.abs(seconds) >= size) return words.format(Math.round(seconds / size), unit)
  }
  return words.format(0, 'minute')
}

const withUnit = (text: string, unit: string) =>
  unit ? `${text}${/^[%°]$/.test(unit) ? '' : ' '}${unit}` : text

/** A value in the words and numbers of the page's language. */
export function describeValue(value: Json | undefined, format: Format, now: number): string {
  const { as, unit } = format
  if (value === undefined || value === null || value === '') return NONE
  const number = toNumber(value)
  const places = format.decimals === 'auto' ? undefined : Number(format.decimals)
  const figure = (amount: number, options: Intl.NumberFormatOptions = {}) =>
    amount.toLocaleString(locale(), {
      ...options,
      ...(places === undefined
        ? options.style === 'currency'
          ? {}
          : { maximumFractionDigits: 6 }
        : { minimumFractionDigits: places, maximumFractionDigits: places }),
    })
  if (number !== null) {
    if (as === 'number' || (as === 'auto' && (typeof value === 'number' || places !== undefined))) {
      return withUnit(figure(number), unit)
    }
    if (as === 'percent') return figure(number / 100, { style: 'percent' })
    if (as === 'fraction') return figure(number, { style: 'percent' })
    if (as === 'currency') return figure(number, { style: 'currency', currency: format.currency })
  }
  if (as === 'date' || as === 'time' || as === 'ago') {
    const time = toTime(value)
    if (time !== null) {
      // A date with no time is the same day everywhere.
      const zone = isPlainDate(value) ? { timeZone: 'UTC' } : {}
      if (as === 'ago') return describeAgo(time, now)
      return new Date(time).toLocaleString(locale(), {
        dateStyle: 'medium',
        ...(as === 'time' && !isPlainDate(value) && { timeStyle: 'short' }),
        ...zone,
      })
    }
  }
  const text = asText(value).slice(0, LONGEST)
  if (typeof value === 'boolean' || as === 'yes_no') {
    if (YES.test(text)) return t('Yes')
    if (NO.test(text)) return t('No')
  }
  return withUnit(text, unit)
}

/** What to show for a value once its rules have been applied. */
export function useShown(value: Json | undefined, format: Format) {
  const now = useMinute(format.as === 'ago')
  const rule = findRule(format.rules, value)
  return {
    text: rule?.show || describeValue(value, format, now),
    colour: rule && rule.colour !== 'none' ? (rule.colour as LabelColour) : null,
  }
}

/** A value in a row, with a coloured label if a rule gives it a colour. */
export function ShownValue({ value, format }: { value: Json | undefined; format: Format }) {
  const { text, colour } = useShown(value, format)
  return colour ? <Pill colour={colour}>{text}</Pill> : <>{text}</>
}

/** Draws what a reading says, and explains if it cannot, or if it is old. */
export function WithReply({ replies, children }: { replies: Reply[]; children: () => ReactNode }) {
  const failed = replies.find(({ error }) => error !== null)
  if (replies.every(({ data }) => data === undefined)) {
    return failed ? (
      <ErrorMessage error={failed.error} />
    ) : (
      <p className="pds-hint">{t('Loading…')}</p>
    )
  }
  return (
    <>
      {children()}
      {failed && (
        <p className="pds-hint pt-2">
          {failed.readAt && `${t('Last read {time}.', { time: formatTime(failed.readAt) })} `}
          {failed.error}
        </p>
      )}
    </>
  )
}
