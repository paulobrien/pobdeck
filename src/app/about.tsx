import { version } from '../../package.json'
import { t } from './language.js'

const RELEASES = 'https://github.com/paulobrien/pobdeck/releases'

/** The release this page was built from, to quote in a report or to compare with the newest. */
export function About() {
  return (
    <p className="pds-hint">
      {t('BotDeck version {version}.', { version })}{' '}
      <a className="deck-link" href={RELEASES} target="_blank" rel="noopener noreferrer">
        {t('See all releases')}
      </a>
    </p>
  )
}
