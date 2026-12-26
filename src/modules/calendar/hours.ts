import { daysBetween } from '../../shared/dates.js'

/** The parts of an event that say when it is. */
export interface Timed {
  date: string
  endDate: string
  time: string
  endTime: string
}
export interface Placed<Event> {
  event: Event
  /** Minutes from midnight. */
  top: number
  height: number
  /** Parts of the width of the day. */
  left: number
  width: number
}

const DAY = 24 * 60
/** Less than this has no room for its title. */
const SHORTEST = 30
/** For an event that does not say when it ends. */
const USUAL = 60

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

/** Without a time, or too long to draw against the hours. */
export const isAllDay = ({ date, endDate, time }: Timed) =>
  time === '' || daysBetween(date, endDate) > 1

/** Where to draw the events of a day against its hours. Ones at the same time share the width. */
export function sideBySide<Event extends Timed>(events: Event[], day: string): Placed<Event>[] {
  const placed = events
    .filter((event) => !isAllDay(event))
    .map((event) => {
      const top = event.date < day ? 0 : minutes(event.time)
      const end = event.endDate > day ? DAY : event.endTime ? minutes(event.endTime) : top + USUAL
      const height = Math.min(DAY, Math.max(end, top + SHORTEST)) - top
      return { event, top, height, left: 0, width: 1 }
    })
    // One that ends at 00:00 has nothing on its last day.
    .filter(({ event, height }) => height > 0 && !(event.date < day && event.endTime === '00:00'))
    .sort((a, b) => a.top - b.top || b.height - a.height)

  let group: { item: Placed<Event>; column: number }[] = []
  let columns: number[] = []
  const finish = () => {
    for (const { item, column } of group) {
      item.left = column / columns.length
      item.width = 1 / columns.length
    }
    group = []
    columns = []
  }
  for (const item of placed) {
    if (columns.every((end) => end <= item.top)) finish()
    const free = columns.findIndex((end) => end <= item.top)
    const column = free === -1 ? columns.length : free
    columns[column] = item.top + item.height
    group.push({ item, column })
  }
  finish()
  return placed
}
