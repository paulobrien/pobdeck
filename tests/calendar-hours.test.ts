import { expect, test } from 'vitest'
import { isAllDay, sideBySide } from '../src/modules/calendar/hours.js'

const event = (time: string, endTime = '', date = '2026-12-22', endDate = date) => ({
  date,
  endDate,
  time,
  endTime,
})
const place = (events: ReturnType<typeof event>[], day = '2026-12-22') =>
  sideBySide(events, day).map(({ top, height, left, width }) => [top, height, left, width])

test('an event is drawn from its start to its end', () => {
  expect(place([event('09:30', '11:00')])).toEqual([[570, 90, 0, 1]])
  expect(place([event('09:30')])).toEqual([[570, 60, 0, 1]])
  expect(place([event('09:30', '09:35')])).toEqual([[570, 30, 0, 1]])
})

test('events at the same time share the width, and others do not', () => {
  expect(
    place([
      event('09:00', '11:00'),
      event('10:00', '10:30'),
      event('10:30', '12:00'),
      event('12:00', '13:00'),
    ]),
  ).toEqual([
    [540, 120, 0, 0.5],
    [600, 30, 0.5, 0.5],
    [630, 90, 0.5, 0.5],
    [720, 60, 0, 1],
  ])
})

test('an event past midnight is drawn on both days', () => {
  const late = event('22:00', '01:00', '2026-12-22', '2026-12-23')
  expect(place([late])).toEqual([[1320, 120, 0, 1]])
  expect(place([late], '2026-12-23')).toEqual([[0, 60, 0, 1]])
  const midnight = event('22:00', '00:00', '2026-12-22', '2026-12-23')
  expect(place([midnight], '2026-12-23')).toEqual([])
  expect(place([event('23:50', '23:55')])).toEqual([[1430, 10, 0, 1]])
})

test('events without a time, or longer than a day, are not against the hours', () => {
  expect(isAllDay(event(''))).toBe(true)
  expect(isAllDay(event('09:00', '10:00', '2026-12-22', '2026-12-24'))).toBe(true)
  expect(place([event('')])).toEqual([])
})
