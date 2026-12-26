import { runCommand } from '../../app/api.js'
import { plural, t, type Message, type PluralMessage } from '../../app/language.js'
import { useCommand } from '../../app/deck.js'
import type { LabelColour } from '../../shared/colours.js'
import type { Unit, Weekday } from '../../shared/dates.js'

export type Priority = 'none' | 'low' | 'medium' | 'high'
export const PRIORITIES: Record<Priority, Message> = {
  none: 'None|priority',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
}
export const LEVELS: Record<Exclude<Priority, 'none'>, Message> = {
  low: 'Low priority',
  medium: 'Medium priority',
  high: 'High priority',
}
export interface Subtask {
  text: string
  done: boolean
}
export interface TaskRepeat {
  every: number
  unit: Unit
  weekdays: Weekday[]
}
export interface Task {
  id: string
  version: number
  title: string
  notes: string
  column: string
  category: string | null
  due: string | null
  priority: Priority
  subtasks: Subtask[]
  repeat: TaskRepeat | null
  done: boolean
}
export interface Column {
  id: string
  version: number
  name: string
  done: boolean
}
export interface Category {
  id: string
  version: number
  name: string
  colour: LabelColour
}
export interface TaskList {
  today: string
  counts: { open: number; overdue: number; today: number; doneToday: number }
  columns: Column[]
  categories: Category[]
  total: number
  tasks: Task[]
}
/** What a new task starts with. */
export type NewTask = Partial<Pick<Task, 'column' | 'category' | 'due'>>

/** Opens one task over the list of them. */
export const addressOf = (id: string) => `#/tasks/${id}`

export const useTasks = (input: object) => useCommand<TaskList>('tasks_list', input)

export const updateTask = ({ id, version }: Pick<Task, 'id' | 'version'>, values: object) =>
  runCommand('tasks_update', { tasks: [{ id, version, ...values }] })

const REPEATS: Record<Unit, [each: Message, several: PluralMessage]> = {
  day: ['Every day', 'Every {count} days'],
  week: ['Every week', 'Every {count} weeks'],
  month: ['Every month', 'Every {count} months'],
  year: ['Every year', 'Every {count} years'],
}

export function describeRepeat({ every, unit }: TaskRepeat) {
  const [each, several] = REPEATS[unit]
  return every === 1 ? t(each) : plural(every, each, several)
}
