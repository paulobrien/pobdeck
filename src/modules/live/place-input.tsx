import { useEffect, useRef, useState } from 'react'
import { runCommand } from '../../app/api.js'
import type { SettingEditor } from '../../app/deck.js'
import { currentLanguage, t } from '../../app/language.js'
import { readPlace } from './places.js'

const PAUSE_MS = 350
type Found = { places: string[] } | { error: string } | null

/** Finds a place by its name. What is chosen has its position too, which the owner need not see. */
export const PlaceInput: SettingEditor = ({ id, value, onChange }) => {
  const chosen = readPlace(value)?.name ?? ''
  const [text, setText] = useState(chosen)
  const [found, setFound] = useState<Found>(null)
  const input = useRef<HTMLInputElement>(null)
  const name = text.trim()
  const isChosen = chosen !== '' && name === chosen
  const places = found && 'places' in found ? found.places : []

  useEffect(() => {
    setFound(null)
    if (isChosen || name.length < 2) return
    let current = true
    const timer = setTimeout(() => {
      runCommand<{ places: string[] }>('weather_places', {
        name,
        language: currentLanguage(),
      }).then(
        (reply) => current && setFound(reply),
        (error: Error) => current && setFound({ error: error.message }),
      )
    }, PAUSE_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [name, isChosen])

  // The browser says this if the form is sent with only a name typed.
  useEffect(() => {
    input.current?.setCustomValidity(isChosen ? '' : t('Choose a place from the list.'))
  }, [isChosen])

  function choose(place: string) {
    setText(readPlace(place)!.name)
    onChange(place)
    input.current?.focus()
  }

  return (
    <div className="grid gap-2">
      <input
        ref={input}
        id={id}
        className="pds-input"
        type="search"
        maxLength={100}
        autoComplete="off"
        placeholder={t('Search for a town')}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || isChosen || event.nativeEvent.isComposing) return
          event.preventDefault()
          if (places[0]) choose(places[0])
        }}
      />
      {places.length > 0 && (
        <ul className="deck-places">
          {places.map((place) => (
            <li key={place}>
              <button type="button" onClick={() => choose(place)}>
                {readPlace(place)!.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="pds-hint empty:hidden" role="status">
        {!isChosen && name.length >= 2
          ? !found
            ? t('Searching…')
            : 'error' in found
              ? found.error
              : places.length === 0
                ? t('No place with that name was found.')
                : ''
          : ''}
      </p>
    </div>
  )
}
