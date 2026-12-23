import { t } from '../../app/language.js'
import { useState, type FormEvent } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { useDeck } from '../../app/deck.js'
import { Dialog } from '../../app/dialog.js'
import { Field } from '../../app/fields.js'
import { describe, formatTime } from '../../app/format.js'
import { addressOf, type Image } from './images.js'

export function ImageDialog({
  image: opened,
  onClose,
}: {
  image: Omit<Image, 'address'>
  onClose: () => void
}) {
  // The version being edited stays fixed, so a change made meanwhile is noticed when saving.
  const [image] = useState(opened)
  const [name, setName] = useState(image.name)
  const [alt, setAlt] = useState(image.alt)
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const { id, version } = image

  const finish = (input: object, close: () => void) =>
    void run(async () => {
      await runCommand('image_edit', { id, version, ...input })
      await refresh()
      close()
    })
  function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    if (name === image.name && alt === image.alt) close()
    else finish({ action: 'update', name, alt }, close)
  }

  return (
    <Dialog title={t('Picture')} onClose={onClose}>
      {(close) => (
        <form onSubmit={(event) => submit(event, close)} className="grid gap-4">
          <a href={addressOf(id)} target="_blank" rel="noopener" title={t('Open full size')}>
            <img className="deck-image-preview" src={addressOf(id)} alt={image.alt || image.name} />
          </a>
          <Field label={t('Name')}>
            {(fieldId) => (
              <input
                id={fieldId}
                className="pds-input"
                required
                maxLength={100}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            )}
          </Field>
          <Field label={t('Description, for people who cannot see it')}>
            {(fieldId) => (
              <textarea
                id={fieldId}
                className="pds-input pds-textarea"
                rows={2}
                maxLength={500}
                value={alt}
                onChange={(event) => setAlt(event.target.value)}
              />
            )}
          </Field>
          <p className="pds-hint break-words">
            {t('{size} KB · {time} by {name}', {
              size: Math.max(1, Math.round(image.bytes / 1024)),
              time: formatTime(image.updatedAt),
              name: describe(image.updatedBy),
            })}
          </p>
          <ErrorMessage error={error} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="pds-button pds-button-primary" disabled={busy}>
              {t('Save')}
            </button>
            <button
              type="button"
              className="pds-button"
              disabled={busy}
              onClick={() => finish({ action: 'delete' }, close)}
            >
              {t('Delete')}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
