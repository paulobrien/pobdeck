import type { ModuleUi } from '../../app/deck.js'
import { Connections } from './connections.js'
import { useNamedValues } from './data.js'
import { editors } from './picker.js'
import { LiveChart, LiveList, LiveValue, LiveValues } from './widgets.js'

export default {
  widgets: {
    live_value: LiveValue,
    live_values: LiveValues,
    live_list: LiveList,
    live_chart: LiveChart,
  },
  editors,
  settings: Connections,
  useNamedValues,
} satisfies ModuleUi
