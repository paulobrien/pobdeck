import { z } from 'zod'
import { ICON_NAMES } from '../../shared/icons.js'
import { arrangeDashboards } from '../../shared/pages.js'
import { defineWrite } from './define.js'
import { editTarget, needTarget } from './edit.js'
import { CommandError } from './errors.js'
import {
  checkOthers,
  checkRoom,
  findRecord,
  listRecords,
  type RecordType,
  type StoredRecord,
} from './store.js'

const MAX_DASHBOARDS = 20

const dashboardData = z.object({
  name: z.string().trim().min(1).max(50),
  icon: z.enum(ICON_NAMES).optional(),
})
type DashboardData = z.infer<typeof dashboardData>

const ROOM = { max: MAX_DASHBOARDS, message: `A deck holds up to ${MAX_DASHBOARDS} dashboards.` }

export const dashboardType: RecordType<DashboardData> = {
  name: 'dashboard',
  table: 'dashboards',
  schema: dashboardData,
  title: ({ name }) => name,
  checkRestore: (db, back) => checkRoom(db, dashboardType, { ...ROOM, adding: back.length }),
  checkTrash: (db, ids) =>
    checkOthers(db, dashboardType, ids, { message: 'A deck needs at least one dashboard.' }),
}

export const dashboardSchema = dashboardData.extend({
  id: z.string(),
  version: z.number().int(),
})

const toDashboard = ({ id, version, data }: StoredRecord<DashboardData>) => ({
  id,
  version,
  ...data,
})

/** In the owner's order. Any they have not placed follow, oldest first. */
export const readDashboards = async (db: D1Database, order: readonly string[]) =>
  arrangeDashboards(
    (await listRecords(db, dashboardType, 'live', MAX_DASHBOARDS)).reverse().map(toDashboard),
    order,
  )

export const dashboardEdit = defineWrite({
  name: 'dashboard_edit',
  title: 'Add, change or delete a dashboard',
  description:
    'Change the deck’s dashboards, such as Work or Weekend. A new one is empty: pass its id to widgets_add to fill it. Deleting moves it to the trash with its widgets, which come back with it. The last dashboard cannot be deleted. To change their order, use settings_update.',
  input: z.object({
    ...editTarget('deck_overview'),
    name: dashboardData.shape.name.optional().describe('Needed for add.'),
    icon: z
      .enum(ICON_NAMES)
      .nullable()
      .optional()
      .describe('Shown beside its name in the side bar. Null for the usual one.'),
  }),
  output: z.object({ dashboard: dashboardSchema }),
  destructive: true,
  async prepare({ action, name, icon, ...rest }, { db }, draft) {
    if (action === 'add' && name === undefined) {
      throw new CommandError('invalid_input', 'Give the dashboard a name.')
    }
    if (action === 'add') {
      await checkRoom(db, dashboardType, ROOM)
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
