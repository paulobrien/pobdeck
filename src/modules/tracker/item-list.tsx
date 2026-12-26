import { useState } from 'react'
import { useDeck } from '../../app/deck.js'
import { useHasPanel } from '../../app/detail-panel.js'
import { WaitingComments } from '../../app/comments.js'
import { describeDate } from '../../app/format.js'
import { addRecent } from '../../app/recent.js'
import { ItemDialog, ItemPanel } from './item-dialog.js'
import { StatusLabel, type Item } from './items.js'

/** Opens one item at a time, from any list of them. */
export function useItemDialog(items: Item[], hasSide = false) {
  const hasPanel = useHasPanel() && hasSide
  const [opened, setOpened] = useState<Item | 'new' | null>(null)
  const groups = [...new Set(items.map(({ group }) => group))]
  const current = opened === 'new' ? undefined : items.find(({ id }) => id === opened?.id)
  const shown = opened === 'new' ? undefined : (current ?? opened ?? undefined)
  const panel = hasPanel && shown && (
    <ItemPanel key={shown.id} item={shown} groups={groups} onClose={() => setOpened(null)} />
  )
  const dialog = opened && !panel && (
    <ItemDialog item={shown} groups={groups} onClose={() => setOpened(null)} />
  )
  const open = (item: Item | 'new') => {
    if (item !== 'new') addRecent({ type: 'tracked item', ...item })
    setOpened(item)
  }
  return { open, dialog, panel, current: shown?.id }
}

export function ItemList({
  items,
  current,
  open,
}: {
  items: Item[]
  /** The id of the one open beside the list. */
  current?: string | undefined
  open: (item: Item) => void
}) {
  const { today } = useDeck()
  return (
    <ul className="deck-items">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className="deck-item"
            aria-current={item.id === current || undefined}
            onClick={() => open(item)}
          >
            <span className="deck-link-title">{item.title}</span>
            {item.headline && <span className="deck-item-text">{item.headline}</span>}
            <span className="pds-hint deck-item-status">
              <StatusLabel status={item.status} />
              {item.date && <span>{describeDate(item.date, today)}</span>}
              <WaitingComments type="tracked item" id={item.id} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function groupItems(items: Item[]): [string, Item[]][] {
  return [...Map.groupBy(items, ({ group }) => group)].sort(([a], [b]) => a.localeCompare(b))
}
