import { z } from 'zod'
import { ICON_NAMES } from '../../shared/icons.js'
import { arrangeDashboards } from '../../shared/pages.js'
import { checkOthers, checkRoom, listRecords, type RecordType, type StoredRecord } from './store.js'

const MAX_DASHBOARDS = 20

export const dashboardData = z.object({
  name: z.string().trim().min(1).max(50),
  icon: z.enum(ICON_NAMES).optional(),
})
type DashboardData = z.infer<typeof dashboardData>

export const DASHBOARD_ROOM = {
  max: MAX_DASHBOARDS,
  message: `A deck holds up to ${MAX_DASHBOARDS} dashboards.`,
}

export const dashboardType: RecordType<DashboardData> = {
  name: 'dashboard',
  table: 'dashboards',
  schema: dashboardData,
  title: ({ name }) => name,
  checkRestore: (db, back) =>
    checkRoom(db, dashboardType, { ...DASHBOARD_ROOM, adding: back.length }),
  checkTrash: (db, ids) =>
    checkOthers(db, dashboardType, ids, { message: 'A deck needs at least one dashboard.' }),
}

export const dashboardSchema = dashboardData.extend({
  id: z.string(),
  version: z.number().int(),
})

export const toDashboard = ({ id, version, data }: StoredRecord<DashboardData>) => ({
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
