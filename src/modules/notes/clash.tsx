import { t } from '../../app/language.js'
import { Markdown } from '../../app/markdown.js'
import type { TitleOrTextClash } from './saving.js'

/** Shows two versions of one part of a note, and asks which to keep. Neither has been lost. */
export function ClashBox({
  clash,
  who,
  onChoose,
}: {
  clash: TitleOrTextClash
  /** Who made the other change. */
  who: string
  onChoose: (choice: 'mine' | 'theirs' | 'both') => void
}) {
  const side = (label: string, text: string) => (
    <div className="grid content-start gap-2">
      <h4 className="pds-label">{label}</h4>
      <div className="deck-panel">
        {text ? <Markdown text={text} /> : <p className="pds-hint">{t('Deleted')}</p>}
      </div>
    </div>
  )
  return (
    <section className="deck-clash" aria-label={t('Choose which to keep')}>
      <p>
        {clash.part === 'title'
          ? t(
              '{name} changed the same title while you were writing. Nothing is saved until you choose.',
              { name: who },
            )
          : t(
              '{name} changed the same part while you were writing. Nothing is saved until you choose.',
              { name: who },
            )}
      </p>
      <div className="deck-clash-sides">
        {side(t('Yours'), clash.mine)}
        {side(t('Theirs'), clash.theirs)}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          onClick={() => onChoose('mine')}
        >
          {t('Keep mine')}
        </button>
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          onClick={() => onChoose('theirs')}
        >
          {t('Use theirs')}
        </button>
        {clash.part === 'text' && clash.mine && clash.theirs && (
          <button
            type="button"
            className="pds-button pds-button-sm pds-button-outline"
            onClick={() => onChoose('both')}
          >
            {t('Keep both')}
          </button>
        )}
      </div>
    </section>
  )
}
