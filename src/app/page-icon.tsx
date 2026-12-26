import { t, type Message } from './language.js'
import { ICON_NAMES, type IconName } from '../shared/icons.js'
import { isIconName, isPageIcon, MAX_PAGE_ICON } from '../shared/page-icons.js'
import { ChevronDown } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { Icon } from './icons.js'
import { placeBeside } from './menu.js'

const ICON_LABELS: Record<IconName, Message> = {
  home: 'Home|icon',
  family: 'Family|icon',
  work: 'Work|icon',
  money: 'Money|icon',
  fun: 'Fun|icon',
  health: 'Health|icon',
  fitness: 'Fitness|icon',
  food: 'Food|icon',
  travel: 'Travel|icon',
  car: 'Car|icon',
  shopping: 'Shopping|icon',
  parcel: 'Parcel|icon',
  pet: 'Pet|icon',
  garden: 'Garden|icon',
  gift: 'Gift|icon',
  music: 'Music|icon',
  book: 'Book|icon',
  game: 'Game|icon',
  trophy: 'Trophy|icon',
  calendar: 'Calendar|icon',
  clock: 'Clock|icon',
  bell: 'Bell|icon',
  alert: 'Alert|icon',
  eye: 'Eye|icon',
  check: 'Check|icon',
  list: 'List|icon',
  note: 'Note|icon',
  mail: 'Mail|icon',
  phone: 'Phone|icon',
  picture: 'Picture|icon',
  chart: 'Chart|icon',
  target: 'Target|icon',
  flame: 'Flame|icon',
  star: 'Star|icon',
  sparkles: 'Sparkles|icon',
  sun: 'Sun|icon',
  moon: 'Moon|icon',
  weather: 'Weather|icon',
  link: 'Link|icon',
  code: 'Code|icon',
  device: 'Device|icon',
  lock: 'Lock|icon',
  tag: 'Tag|icon',
}

/** A built-in icon or an emoji. Decoration only: the words beside it say what it means. */
export function PageIcon({ icon }: { icon: string }) {
  if (!icon) return null
  if (isIconName(icon)) return <Icon name={icon} />
  return (
    <span className="deck-emoji" aria-hidden="true">
      {icon}
    </span>
  )
}

const EMOJI = 'emoji'
export const nameOfIcon = (icon: IconName) => t(ICON_LABELS[icon])

/** A button that shows the choice, and opens all the icons to look through. */
function IconChoice({
  id,
  value,
  emoji = false,
  onChange,
}: {
  id: string
  /** An icon's name, `EMOJI`, or nothing. */
  value: string
  /** Whether an emoji will do too. */
  emoji?: boolean
  onChange: (value: string) => void
}) {
  const list = useId()
  const button = useRef<HTMLButtonElement>(null)
  const popover = useRef<HTMLDivElement>(null)
  const close = () => popover.current!.hidePopover()
  const words = { '': t('None'), ...(emoji && { [EMOJI]: t('Emoji…') }) }
  const choice = (name: string, label: string, icon?: ReactNode) => (
    <label
      key={name}
      className="deck-icon-choice"
      data-words={icon ? undefined : ''}
      title={icon ? label : undefined}
      // A press chooses and closes. The arrow keys choose too, and leave it open.
      onClick={({ target }) => {
        if (!(target instanceof HTMLInputElement)) requestAnimationFrame(close)
      }}
    >
      <input
        type="radio"
        name={list}
        className="sr-only"
        aria-label={label}
        checked={value === name}
        onChange={() => onChange(name)}
      />
      {icon ?? label}
    </label>
  )
  return (
    <>
      <button
        ref={button}
        type="button"
        id={id}
        className="pds-button pds-button-outline justify-self-start"
        aria-haspopup="dialog"
        aria-describedby={`${list}-value`}
        popoverTarget={list}
      >
        {isIconName(value) && <Icon name={value} />}
        <span id={`${list}-value`}>
          {isIconName(value) ? nameOfIcon(value) : value === EMOJI ? words[EMOJI] : words['']}
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
      <div
        ref={popover}
        id={list}
        popover="auto"
        role="radiogroup"
        aria-label={t('Icon')}
        className="deck-menu deck-icon-choices"
        onToggle={({ newState }) => {
          if (newState !== 'open') return
          placeBeside(popover.current!, button.current!.getBoundingClientRect())
          popover.current!.querySelector<HTMLElement>(':checked')?.focus()
        }}
        onKeyDown={(event) => {
          if (!['Enter', 'Escape', 'Tab'].includes(event.key)) return
          // Enter would send the form that this is in, and Escape could close its dialog.
          if (event.key !== 'Tab') event.preventDefault()
          close()
        }}
      >
        {Object.entries(words).map(([name, label]) => choice(name, label))}
        {ICON_NAMES.map((name) => choice(name, nameOfIcon(name), <Icon name={name} />))}
      </div>
    </>
  )
}

/** Chooses a built-in icon or takes an emoji. */
export function PageIconInput({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  const [typing, setTyping] = useState(false)
  // Only an empty box needs to be remembered. What is in it says which kind it is.
  const emoji = value === '' ? typing : !isIconName(value)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <IconChoice
        id={id}
        value={emoji ? EMOJI : value}
        emoji
        onChange={(chosen) => {
          setTyping(chosen === EMOJI)
          onChange(chosen === EMOJI ? '' : chosen)
        }}
      />
      {emoji && (
        <input
          className="pds-input deck-emoji-input"
          aria-label={t('Emoji')}
          maxLength={MAX_PAGE_ICON}
          aria-invalid={!isPageIcon(value)}
          value={value}
          onChange={(event) => onChange(event.target.value.trim())}
        />
      )}
    </div>
  )
}

/** Chooses a built-in icon, or none. */
export function IconSelect({
  id,
  value,
  onChange,
}: {
  id: string
  value: IconName | null
  onChange: (value: IconName | null) => void
}) {
  return (
    <IconChoice
      id={id}
      value={value ?? ''}
      onChange={(name) => onChange((name || null) as IconName | null)}
    />
  )
}
