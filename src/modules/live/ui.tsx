import { gallery } from './gallery.js'
import { Plug } from 'lucide-react'
import type { ModuleUi } from '../../app/deck.js'
import { Connections } from './connections.js'
import { useNamedValues } from './data.js'
import { editors } from './picker.js'
import { LiveChart, LiveList, LiveValue, LiveValues } from './widgets.js'

export default {
  gallery,
  widgets: {
    live_value: LiveValue,
    live_values: LiveValues,
    live_list: LiveList,
    live_chart: LiveChart,
  },
  editors,
  settings: { name: 'live', title: 'Live data', icon: Plug, component: Connections },
  useNamedValues,
} satisfies ModuleUi
