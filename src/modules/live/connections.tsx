import { useId, useState, type FormEvent } from 'react'
import { ErrorMessage, useAction } from '../../app/action.js'
import { runCommand } from '../../app/api.js'
import { useCommand, useDeck } from '../../app/deck.js'
import { Dialog } from '../../app/dialog.js'
import { Field } from '../../app/fields.js'
import { plural, t, type Message } from '../../app/language.js'
import type { Json } from '../../shared/live.js'
import { JsonTree } from './picker.js'
import { TEMPLATES } from './templates.js'

type Kind = 'none' | 'bearer' | 'basic' | 'query'
interface Source {
  id: string
  version: number
  name: string
  shared: boolean
  minutes: number
  address: string
  signIn: { kind: Kind; name: string; headers: string[] }
  readings: { id: string; name: string; path: string; error: string | null }[]
}

const GUIDE = 'https://github.com/paulobrien/pobdeck#live-data'

/** Services the deck reads, in Settings. */
export function Connections() {
  const { data, error } = useCommand<{ sources: Source[] }>('live_sources')
  const [open, setOpen] = useState<Source | 'new' | null>(null)
  return (
    <section className="pds-card pds-card-lg grid gap-3">
      <h2 className="pds-card-title">{t('Live data')}</h2>
      <p className="pds-hint">
        {t(
          'Connect a service that has an API, then show what it says in live widgets, charts and custom HTML.',
        )}{' '}
        <a className="deck-link" href={GUIDE} target="_blank" rel="noopener noreferrer">
          {t('How it works')}
        </a>
      </p>
      <ErrorMessage error={error} />
      {data && data.sources.length > 0 && (
        <ul className="grid gap-2">
          {data.sources.map((source) => {
            const failed = source.readings.filter(({ error }) => error !== null).length
            return (
              <li key={source.id} className="deck-panel flex items-center justify-between gap-3">
                <span className="grid min-w-0 gap-1 break-words">
                  <span className="pds-label">{source.name}</span>
                  <span className="pds-hint">
                    {plural(source.readings.length, 'One reading', '{count} readings')}
                    {failed > 0 && `. ${plural(failed, 'One failed', '{count} failed')}`}
                  </span>
                </span>
                <button
                  type="button"
                  className="pds-button pds-button-sm pds-button-outline"
                  aria-label={t('Edit {name}', { name: source.name })}
                  onClick={() => setOpen(source)}
                >
                  {t('Edit')}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <button
        type="button"
        className="pds-button pds-button-outline justify-self-start"
        onClick={() => setOpen('new')}
      >
        {t('Add a connection')}
      </button>
      {open && (
        <Dialog
          title={open === 'new' ? t('Add a connection') : t('Edit {name}', { name: open.name })}
          onClose={() => setOpen(null)}
        >
          {(close) => <SourceForm source={open === 'new' ? null : open} close={close} />}
        </Dialog>
      )}
    </section>
  )
}

const KINDS: Record<Kind, Message> = {
  none: 'No sign-in',
  bearer: 'A key or token',
  basic: 'A username and password',
  query: 'A key in the address',
}
const EVERY: Record<number, Message> = {
  1: 'Every minute',
  5: 'Every 5 minutes',
  15: 'Every 15 minutes',
  60: 'Every hour',
  360: 'Every 6 hours',
  1440: 'Every day',
}

interface Reading {
  key: string
  id?: string
  name: string
  path: string
}
interface SignIn {
  kind: Kind
  name: string
  secret: string
  headers: { name: string; value: string }[]
}
const NO_SIGN_IN: SignIn = { kind: 'none', name: '', secret: '', headers: [] }
const newReading = (name = '', path = ''): Reading => ({ key: crypto.randomUUID(), name, path })

function SourceForm({ source, close }: { source: Source | null; close: () => void }) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const [name, setName] = useState(source?.name ?? '')
  const [address, setAddress] = useState(source?.address ?? '')
  const [shared, setShared] = useState(source?.shared ?? true)
  const [minutes, setMinutes] = useState(source?.minutes ?? 15)
  /** Null keeps the one that is saved, which the page is never given. */
  const [signIn, setSignIn] = useState<SignIn | null>(source ? null : NO_SIGN_IN)
  const [readings, setReadings] = useState<Reading[]>(
    source
      ? source.readings.map(({ id, name, path }) => ({ key: id, id, name, path }))
      : [newReading()],
  )

  function start(chosen: string) {
    const template = TEMPLATES.find(({ name }) => name === chosen)
    if (!template) return
    setName(template.name)
    setAddress(template.address)
    setSignIn({ ...NO_SIGN_IN, kind: template.signIn })
    setReadings(template.readings.map(({ name, path }) => newReading(name, path)))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      await runCommand('live_source_save', {
        ...(source && { id: source.id, version: source.version }),
        name,
        shared,
        minutes,
        address,
        ...(signIn && { signIn }),
        readings: readings.map(({ id, name, path }) => ({ ...(id && { id }), name, path })),
      })
      await refresh()
      close()
    })
  }
  const remove = () =>
    run(async () => {
      await runCommand('live_source_delete', { id: source!.id, version: source!.version })
      await refresh()
      close()
    })

  return (
    <form onSubmit={submit} className="grid gap-4">
      {!source && (
        <Field label={t('Start from')}>
          {(id) => (
            <select
              id={id}
              className="pds-input"
              defaultValue=""
              onChange={(event) => start(event.target.value)}
            >
              <option value="">{t('Any service')}</option>
              {TEMPLATES.map(({ name }) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <Field label={t('Name')}>
        {(id) => (
          <input
            id={id}
            className="pds-input"
            required
            maxLength={50}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-2">
        <Field label={t('Address')}>
          {(id) => (
            <input
              id={id}
              className="pds-input"
              required
              maxLength={2000}
              inputMode="url"
              autoComplete="off"
              placeholder="https://api.example.com"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
          )}
        </Field>
        <p className="pds-hint">
          {t(
            'The part that is the same for everything you read. It must be on the internet, as the deck cannot reach your home network.',
          )}
        </p>
      </div>

      {signIn ? (
        <SignInFields signIn={signIn} onChange={setSignIn} />
      ) : (
        <div className="deck-panel flex flex-wrap items-center justify-between gap-3">
          <span className="grid gap-1">
            <span className="pds-label">{t('Sign-in|service')}</span>
            <span className="pds-hint">
              {[t(KINDS[source!.signIn.kind]), ...source!.signIn.headers].join(', ')}
            </span>
          </span>
          <button
            type="button"
            className="pds-button pds-button-sm pds-button-outline"
            onClick={() =>
              setSignIn({
                ...NO_SIGN_IN,
                kind: source!.signIn.kind,
                name: source!.signIn.name,
                headers: source!.signIn.headers.map((name) => ({ name, value: '' })),
              })
            }
          >
            {t('Replace')}
          </button>
        </div>
      )}

      <fieldset className="grid gap-3">
        <legend className="pds-label mb-2">{t('What to read')}</legend>
        {readings.map((reading, index) => (
          <ReadingFields
            key={reading.key}
            reading={reading}
            request={{ ...(source && { id: source.id }), address, ...(signIn && { signIn }) }}
            onChange={(changed) => setReadings(readings.with(index, changed))}
            remove={
              readings.length > 1 ? () => setReadings(readings.toSpliced(index, 1)) : undefined
            }
          />
        ))}
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline justify-self-start"
          disabled={readings.length >= 20}
          onClick={() => setReadings([...readings, newReading()])}
        >
          {t('Read something else too')}
        </button>
        <p className="pds-hint">
          {t('Use {today}, {today-7} or {today+7} in a path for a date that keeps up.')}
        </p>
      </fieldset>

      <Field label={t('Look for changes')}>
        {(id) => (
          <select
            id={id}
            className="pds-input"
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value))}
          >
            {Object.entries(EVERY).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
        )}
      </Field>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="deck-checkbox"
          checked={shared}
          onChange={(event) => setShared(event.target.checked)}
        />
        {t('Let agents read what it says')}
      </label>
      <p className="pds-hint">
        {t(
          'The key is kept in your deck’s database. It is only sent to this address, and is never shown again or given to agents. The deck only reads, so use a key that can do no more than that if the service offers one.',
        )}
      </p>
      <ErrorMessage error={error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="pds-button pds-button-primary" disabled={busy}>
          {t(busy ? 'Saving…' : 'Save')}
        </button>
        {source && (
          <button
            type="button"
            className="pds-button"
            disabled={busy}
            onClick={() => void remove()}
          >
            {t('Delete')}
          </button>
        )}
      </div>
    </form>
  )
}

function SignInFields({
  signIn,
  onChange,
}: {
  signIn: SignIn
  onChange: (signIn: SignIn) => void
}) {
  const { kind, name, secret, headers } = signIn
  const set = (change: Partial<SignIn>) => onChange({ ...signIn, ...change })
  return (
    <>
      <Field label={t('Sign-in|service')}>
        {(id) => (
          <select
            id={id}
            className="pds-input"
            value={kind}
            onChange={(event) => set({ kind: event.target.value as Kind, name: '', secret: '' })}
          >
            {Object.entries(KINDS).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
        )}
      </Field>
      {(kind === 'basic' || kind === 'query') && (
        <Field label={t(kind === 'basic' ? 'Username' : 'What the key is called, such as api_key')}>
          {(id) => (
            <input
              id={id}
              className="pds-input"
              required
              maxLength={200}
              autoComplete="off"
              value={name}
              onChange={(event) => set({ name: event.target.value })}
            />
          )}
        </Field>
      )}
      {kind !== 'none' && (
        <Field label={t(kind === 'basic' ? 'Password' : 'Key')}>
          {(id) => (
            <SecretInput
              id={id}
              required={kind !== 'basic'}
              value={secret}
              onChange={(secret) => set({ secret })}
            />
          )}
        </Field>
      )}
      <details open={headers.length > 0}>
        <summary className="deck-summary">{t('Headers')}</summary>
        <div className="grid gap-3 pt-3">
          <p className="pds-hint">
            {t(
              'For a service that wants its key in a header of its own, such as X-API-Key, or one behind Cloudflare Access.',
            )}
          </p>
          {headers.map((header, index) => (
            <div key={index} className="deck-panel grid gap-3">
              <Field label={t('Header')}>
                {(id) => (
                  <input
                    id={id}
                    className="pds-input"
                    required
                    maxLength={100}
                    autoComplete="off"
                    value={header.name}
                    onChange={(event) =>
                      set({ headers: headers.with(index, { ...header, name: event.target.value }) })
                    }
                  />
                )}
              </Field>
              <Field label={t('Value')}>
                {(id) => (
                  <SecretInput
                    id={id}
                    required
                    value={header.value}
                    onChange={(value) =>
                      set({ headers: headers.with(index, { ...header, value }) })
                    }
                  />
                )}
              </Field>
              <button
                type="button"
                className="pds-button pds-button-sm justify-self-start"
                onClick={() => set({ headers: headers.toSpliced(index, 1) })}
              >
                {t('Remove')}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="pds-button pds-button-sm pds-button-outline justify-self-start"
            disabled={headers.length >= 5}
            onClick={() => set({ headers: [...headers, { name: '', value: '' }] })}
          >
            {t('Add a header')}
          </button>
        </div>
      </details>
    </>
  )
}

const SecretInput = ({
  id,
  value,
  required,
  onChange,
}: {
  id: string
  value: string
  required: boolean
  onChange: (value: string) => void
}) => (
  <input
    id={id}
    type="password"
    className="pds-input"
    required={required}
    maxLength={4000}
    autoComplete="new-password"
    value={value}
    onChange={(event) => onChange(event.target.value)}
  />
)

function ReadingFields({
  reading,
  request,
  onChange,
  remove,
}: {
  reading: Reading
  request: object & { address: string }
  onChange: (reading: Reading) => void
  remove: (() => void) | undefined
}) {
  const { busy, error, run } = useAction()
  const [reply, setReply] = useState<{ value: Json } | null>(null)
  const statusId = useId()
  const test = () => {
    setReply(null)
    void run(async () => {
      const { body } = await runCommand<{ body: string }>('live_source_test', {
        ...request,
        path: reading.path,
      })
      setReply({ value: JSON.parse(body) as Json })
    })
  }
  return (
    <div className="deck-panel grid gap-3">
      <Field label={t('Name')}>
        {(id) => (
          <input
            id={id}
            className="pds-input"
            required
            maxLength={50}
            value={reading.name}
            onChange={(event) => onChange({ ...reading, name: event.target.value })}
          />
        )}
      </Field>
      <Field label={t('Path')}>
        {(id) => (
          <input
            id={id}
            className="pds-input"
            maxLength={2000}
            autoComplete="off"
            spellCheck={false}
            placeholder="/v1/items?limit=10"
            value={reading.path}
            onChange={(event) => onChange({ ...reading, path: event.target.value })}
          />
        )}
      </Field>
      <ErrorMessage error={error} />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="pds-button pds-button-sm pds-button-outline"
          aria-describedby={statusId}
          disabled={busy || !request.address}
          onClick={test}
        >
          {t(busy ? 'Trying…' : 'Test')}
        </button>
        {remove && (
          <button type="button" className="pds-button pds-button-sm" onClick={remove}>
            {t('Remove')}
          </button>
        )}
        <span id={statusId} className="pds-hint" role="status">
          {reply && t('It works. This is the reply:')}
        </span>
      </div>
      {reply && (
        <div className="deck-json-box">
          <JsonTree value={reply.value} />
        </div>
      )}
    </div>
  )
}
