import { useState, type FormEvent } from 'react'
import { ErrorMessage, useAction } from './action.js'
import { runCommand, type Settings } from './api.js'
import { useCommand, useDeck } from './deck.js'
import { Field } from './fields.js'
import { t } from './language.js'

export interface AgentEmailSettings {
  /** What the owner calls the agent. */
  name: string
  to: string
  from: string
  /** False keeps the addresses and sends nothing. */
  on: boolean
  version: number
  /** False if this deployment has no email binding. */
  canSend: boolean
}

const README = 'https://github.com/paulobrien/pobdeck'

/** The ways to tell an agent something from an item: a comment that it looks for, or an email. */
export function AgentMessages() {
  const { settings } = useDeck()
  const { data, error } = useCommand<AgentEmailSettings>('agent_email_read')
  return (
    <>
      {settings && <CommentsSwitch settings={settings} />}
      <ErrorMessage error={error} />
      {data && <AgentEmail key={data.version} saved={data} />}
    </>
  )
}

const Guide = ({ to }: { to: string }) => (
  <a className="deck-link" href={`${README}#${to}`} target="_blank" rel="noopener noreferrer">
    {t('How to set it up')}
  </a>
)

function Switch({
  label,
  on,
  busy,
  turn,
}: {
  label: string
  on: boolean
  busy: boolean
  turn: (on: boolean) => void
}) {
  return (
    <label className="flex items-center gap-3">
      <input
        type="checkbox"
        className="deck-checkbox"
        checked={on}
        disabled={busy}
        onChange={(event) => turn(event.target.checked)}
      />
      {label}
    </label>
  )
}

function CommentsSwitch({ settings: { version, comments } }: { settings: Settings }) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const turn = (on: boolean) =>
    void run(async () => {
      await runCommand('settings_update', { version, comments: on })
      await refresh()
    })
  return (
    <section className="pds-card pds-card-lg grid gap-3">
      <h2 className="pds-card-title">{t('Comments')}</h2>
      <Switch label={t('Comments on items')} on={comments} busy={busy} turn={turn} />
      <p className="pds-hint">
        {t(
          'Leave a comment on a task, event, habit, note or tracked item. Your agent finds it the next time it checks the deck, and can answer there.',
        )}
      </p>
      <p className="pds-hint">
        {t(
          'The deck does not wake your agent. It needs a hook or a scheduled task that looks for changes.',
        )}{' '}
        <Guide to="hooks-hearing-about-your-changes" />
      </p>
      <ErrorMessage error={error} />
    </section>
  )
}

/** For an agent that takes instructions by email. */
function AgentEmail({ saved }: { saved: AgentEmailSettings }) {
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const { version, name, to, from } = saved
  const [on, setOn] = useState(saved.on && to !== '')
  const turn = (next: boolean) => {
    setOn(next)
    // Without addresses there is nothing to save yet.
    if (to === '') return
    void run(async () => {
      await runCommand('agent_email_update', { version, name, to, from, on: next })
      await refresh()
    })
  }
  return (
    <section className="pds-card pds-card-lg grid gap-3">
      <h2 className="pds-card-title">{t('Email')}</h2>
      <Switch label={t('Email your agent')} on={on} busy={busy} turn={turn} />
      <p className="pds-hint">
        {t(
          'For an agent that cannot check the deck by itself, but has its own email address. It adds a button beside the box for comments, and to the requests on tracked items. The emails must come from an address the agent accepts as yours, on a domain you have set up for sending in Cloudflare.',
        )}{' '}
        <Guide to="email-your-agent" />
      </p>
      <ErrorMessage error={error} />
      {on && !saved.canSend && (
        <p className="pds-hint">
          {t('This deployment cannot send email yet. Deploy the newest version first.')}
        </p>
      )}
      {on && saved.canSend && <AgentEmailForm saved={saved} />}
    </section>
  )
}

function AgentEmailForm({ saved }: { saved: AgentEmailSettings }) {
  const { refresh } = useDeck()
  const [name, setName] = useState(saved.name)
  const [to, setTo] = useState(saved.to)
  const [from, setFrom] = useState(saved.from)
  const [sent, setSent] = useState(false)
  const saving = useAction()
  const testing = useAction()
  const changed = name !== saved.name || to !== saved.to || from !== saved.from
  const busy = saving.busy || testing.busy

  function submit(event: FormEvent) {
    event.preventDefault()
    void saving.run(async () => {
      await runCommand('agent_email_update', { version: saved.version, name, to, from })
      await refresh()
    })
  }
  const test = () => {
    setSent(false)
    void testing.run(async () => {
      await runCommand('agent_email_send', {
        text: t(
          'This is a test from my deck. There is nothing to do. Please tell me that it arrived.',
        ),
      })
      setSent(true)
    })
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field label={t('Agent’s name')}>
        {(id) => (
          <input
            id={id}
            className="pds-input"
            maxLength={40}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Agent’s email address')}>
          {(id) => (
            <input
              id={id}
              type="email"
              className="pds-input"
              autoComplete="off"
              required={from !== ''}
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          )}
        </Field>
        <Field label={t('Send from')}>
          {(id) => (
            <input
              id={id}
              type="email"
              className="pds-input"
              autoComplete="off"
              required={to !== ''}
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          )}
        </Field>
      </div>
      <ErrorMessage error={saving.error ?? testing.error} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button type="submit" className="pds-button pds-button-outline" disabled={busy || !changed}>
          {t(saving.busy ? 'Saving…' : 'Save addresses')}
        </button>
        {saved.to !== '' && (
          <button type="button" className="pds-button" disabled={busy || changed} onClick={test}>
            {t(testing.busy ? 'Sending…' : 'Send a test')}
          </button>
        )}
        <span className="pds-hint" role="status">
          {sent && t('Sent. Ask your agent if it arrived.')}
        </span>
      </div>
    </form>
  )
}
