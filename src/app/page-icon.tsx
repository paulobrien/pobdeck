import { t, type Message } from './language.js'
import { ICON_NAMES, type IconName } from '../shared/icons.js'
import { isIconName, isPageIcon, MAX_PAGE_ICON } from '../shared/page-icons.js'
import { useState } from 'react'
import { Icon } from './icons.js'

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
    <div className="flex items-center gap-2">
      <select
        id={id}
        className="pds-input"
        value={emoji ? EMOJI : value}
        onChange={({ target }) => {
          setTyping(target.value === EMOJI)
          onChange(target.value === EMOJI ? '' : target.value)
        }}
      >
        <option value="">{t('None')}</option>
        <option value={EMOJI}>{t('Emoji…')}</option>
        {ICON_NAMES.map((name) => (
          <option key={name} value={name}>
            {nameOfIcon(name)}
          </option>
        ))}
      </select>
      {emoji ? (
        <input
          className="pds-input deck-emoji-input"
          aria-label={t('Emoji')}
          maxLength={MAX_PAGE_ICON}
          aria-invalid={!isPageIcon(value)}
          value={value}
          onChange={(event) => onChange(event.target.value.trim())}
        />
      ) : (
        <PageIcon icon={value} />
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
    <div className="flex items-center gap-2">
      <select
        id={id}
        className="pds-input"
        value={value ?? ''}
        onChange={(event) => onChange((event.target.value || null) as IconName | null)}
      >
        <option value="">{t('None')}</option>
        {ICON_NAMES.map((name) => (
          <option key={name} value={name}>
            {nameOfIcon(name)}
          </option>
        ))}
      </select>
      {value && <Icon name={value} />}
    </div>
  )
}
