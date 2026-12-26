import { z } from 'zod'
import { ICON_NAMES } from '../../shared/icons.js'
import {
  DASHBOARD_ROOM,
  dashboardData,
  dashboardSchema,
  dashboardType,
  toDashboard,
} from './dashboards.js'
import { defineWrite } from './define.js'
import { editTarget, needTarget } from './edit.js'
import { CommandError } from './errors.js'
import { clearExamples } from './examples.js'
import { checkRoom, findRecord } from './store.js'

export const dashboardEdit = defineWrite({
  name: 'dashboard_edit',
  title: 'Add, change or delete a dashboard',
  description:
    'Change the deck’s dashboards, such as Work or Weekend. A new one is empty: pass its id to widgets_add to fill it. Deleting moves it to the trash with its widgets, which come back with it. The last dashboard cannot be deleted. To change their order, use settings_update. If deck_overview says that examples are here, clear_examples moves everything that a new deck was filled with to the trash, whichever dashboard it is on, and keeps the rest. Ask the owner first.',
  input: z.object({
    ...editTarget('deck_overview'),
    action: z.enum(['add', 'update', 'delete', 'clear_examples']),
    name: dashboardData.shape.name.optional().describe('Needed for add.'),
    icon: z
      .enum(ICON_NAMES)
      .nullable()
      .optional()
      .describe('Shown beside its name in the side bar. Null for the usual one.'),
  }),
  output: z.object({
    dashboard: dashboardSchema.optional().describe('Not for clear_examples.'),
    cleared: z.number().int().optional().describe('How many examples went to the trash.'),
  }),
  destructive: true,
  async prepare({ action, name, icon, ...rest }, { db }, draft) {
    if (action === 'clear_examples') {
      const cleared = await clearExamples(db, draft)
      return { summary: 'Cleared the examples', result: { cleared } }
    }
    if (action === 'add' && name === undefined) {
      throw new CommandError('invalid_input', 'Give the dashboard a name.')
    }
    if (action === 'add') {
      await checkRoom(db, dashboardType, DASHBOARD_ROOM)
      return {
        summary: 'Added a dashboard',
        result: {
          dashboard: toDashboard(
            draft.create(dashboardType, { name: name!, ...(icon && { icon }) }),
          ),
        },
      }
    }
    const { id, version } = needTarget(rest)
    const before = await findRecord(db, dashboardType, id)
    if (action === 'update') {
      if (name === undefined && icon === undefined) {
        throw new CommandError('invalid_input', 'Give the dashboard a name or an icon.')
      }
      const kept = icon === undefined ? before.data.icon : icon
      const after = draft.update(dashboardType, before, version, {
        name: name ?? before.data.name,
        ...(kept && { icon: kept }),
      })
      const summary =
        after.data.name === before.data.name ? 'Changed a dashboard' : 'Renamed a dashboard'
      return { summary, result: { dashboard: toDashboard(after) } }
    }
    const after = draft.trash(dashboardType, before, version)
    await dashboardType.checkTrash!(db, [id])
    return { summary: 'Deleted a dashboard', result: { dashboard: toDashboard(after) } }
  },
})
