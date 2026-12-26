import { Bot, Ellipsis, MessageSquare, User } from 'lucide-react'
import { useId, useState } from 'react'
import { ErrorMessage, useAction } from './action.js'
import type { AgentEmailSettings } from './agent-messages.js'
import { runCommand, type Actor } from './api.js'
import { useCommand, useDeck } from './deck.js'
import { describe, formatTime } from './format.js'
import { Pill } from './icons.js'
import { plural, t } from './language.js'
import { Menu } from './menu.js'

interface Comment {
  id: string
  text: string
  /** True until someone deals with what the owner asked. */
  waiting: boolean
  from: 'owner' | 'agent'
  at: string
  by: Actor
}

/** What was typed on an item and not sent, for when it is opened again. */
const drafts = new Map<string, string>()

/**
 * What the owner and agents have said about an item, and a box to say more. Put it after a form,
 * not in it. It draws nothing if comments are off, unless there is a `request` to send.
 */
export function Comments({
  type,
  id,
  request = '',
}: {
  type: string
  id: string
  /** Words an agent has suggested, to go in the box. */
  request?: string
}) {
  const { settings } = useDeck()
  if (settings?.comments) return <WithComments key={id} type={type} id={id} request={request} />
  return request ? <AskAgent key={id + request} about={{ type, id }} request={request} /> : null
}

function WithComments({ type, id, request }: { type: string; id: string; request: string }) {
  const { data, error } = useCommand<{ comments: Comment[] }>('comments_read', { type, id })
  const heading = useId()
  if (!data) return <ErrorMessage error={error} />
  const { comments } = data
  // Not again once it has been asked for, or while something else is.
  const isAsked = comments.some(({ waiting, text }) => waiting || text === request)
  const suggested = isAsked ? '' : request
  return (
    <section className="deck-comments" aria-labelledby={heading}>
      <h3 id={heading} className="pds-label">
        {t('Comments')}
      </h3>
      <ErrorMessage error={error} />
      {comments.length > 0 && (
        <ol className="grid gap-3">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
        </ol>
      )}
      <AskAgent key={suggested} about={{ type, id }} request={suggested} canComment />
    </section>
  )
}

function CommentItem({ comment: { id, text, waiting, from, at, by } }: { comment: Comment }) {
  const { refresh } = useDeck()
  const { error, run } = useAction()
  const Icon = from === 'agent' ? Bot : User
  const change = (action: 'done' | 'reopen' | 'delete') =>
    void run(async () => {
      await runCommand('comment_edit', { action, comments: [id] })
      await refresh()
    })
  return (
    <li className="deck-comment" data-from={from}>
      <header>
        <span className="deck-comment-by">
          <span className="deck-who" title={describe(by)}>
            <Icon aria-hidden="true" />
            <span className="deck-clip">
              {from === 'agent' ? (by.client ?? t('An agent')) : t('You')}
            </span>
          </span>
          <time dateTime={at} className="pds-hint">
            {formatTime(at)}
          </time>
          {waiting && <Pill colour="amber">{t('Waiting|comment')}</Pill>}
        </span>
        <Menu
          label={t('More for this comment')}
          className="pds-button pds-button-sm pds-icon-button"
          items={[
            waiting
              ? { label: t('Mark as dealt with'), run: () => change('done') }
              : { label: t('Set to waiting'), run: () => change('reopen') },
            { label: t('Delete'), destructive: true, run: () => change('delete') },
          ]}
        >
          <Ellipsis aria-hidden="true" />
        </Menu>
      </header>
      {/* Plain text, because agents write it too. */}
      <p className="whitespace-pre-line break-words">{text}</p>
      <ErrorMessage error={error} />
    </li>
  )
}

/** A message the owner can change, then leave as a comment, email to their agent or copy. */
function AskAgent({
  request,
  about,
  canComment = false,
}: {
  request: string
  about: { type: string; id: string }
  canComment?: boolean
}) {
  const id = useId()
  const { refresh } = useDeck()
  const { data: email } = useCommand<AgentEmailSettings>('agent_email_read')
  const draft = `${about.type}:${about.id}`
  const [text, setText] = useState(() => drafts.get(draft) ?? request)
  const [done, setDone] = useState('')
  const adding = useAction()
  const sending = useAction()
  const copying = useAction()
  const canEmail = email !== null && email.canSend && email.on && email.to !== ''
  const agent = email?.name || t('your agent')
  const busy = adding.busy || sending.busy

  const type = (next: string) => {
    if (next === request) drafts.delete(draft)
    else drafts.set(draft, next)
    setText(next)
    setDone('')
  }
  const add = () => {
    setDone('')
    void adding.run(async () => {
      await runCommand('comment_edit', { action: 'add', ...about, text })
      drafts.delete(draft)
      setText('')
      await refresh()
    })
  }
  const send = () => {
    setDone('')
    void sending.run(async () => {
      await runCommand('agent_email_send', { text, about })
      drafts.delete(draft)
      setDone(t('Sent to {agent}.', { agent }))
      await refresh()
    })
  }
  const copy = () => {
    setDone('')
    void copying.run(async () => {
      try {
        await navigator.clipboard.writeText(text)
      } catch {
        throw new Error(
          t('Your browser did not allow copying. Select the text and copy it instead.'),
        )
      }
      setDone(t('Copied. Paste it into your chat.'))
    })
  }

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className={canComment ? 'sr-only' : 'pds-label'}>
        {t('Ask {agent}', { agent })}
      </label>
      <textarea
        id={id}
        className="pds-input pds-textarea"
        rows={canComment && !request ? 2 : 3}
        maxLength={4000}
        placeholder={canComment ? t('Ask {agent}', { agent }) : undefined}
        value={text}
        onChange={(event) => type(event.target.value)}
        onKeyDown={(event) => {
          if (!canComment || event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return
          event.preventDefault()
          if (text.trim() && !busy) add()
        }}
      />
      <ErrorMessage error={adding.error ?? sending.error ?? copying.error} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {canComment && (
          <button
            type="button"
            className="pds-button pds-button-outline"
            disabled={busy || text.trim() === ''}
            onClick={add}
          >
            {t('Add comment')}
          </button>
        )}
        {canEmail && (
          <button
            type="button"
            className={`pds-button ${canComment ? '' : 'pds-button-outline'}`}
            disabled={busy || text.trim() === ''}
            onClick={send}
          >
            {sending.busy ? t('Sending…') : t('Email {agent}', { agent })}
          </button>
        )}
        {request && (
          <button
            type="button"
            className={`pds-button ${canComment || canEmail ? '' : 'pds-button-outline'}`}
            disabled={busy}
            onClick={copy}
          >
            {t('Copy request')}
          </button>
        )}
        <span className="pds-hint" role="status">
          {done}
        </span>
      </div>
      {email && !canComment && (
        <p className="pds-hint">
          {canEmail
            ? t(
                'The email also says which item this is about, and asks {agent} to delete it afterwards.',
                { agent },
              )
            : t('To send it from here, turn on comments or email in Settings.')}
        </p>
      )}
    </div>
  )
}

/** How many comments on an item wait for an agent, for a list of items. Nothing if there are none. */
export function WaitingComments({ type, id }: { type: string; id: string }) {
  const { waitingComments } = useDeck()
  const count = waitingComments.filter(
    (comment) => comment.type === type && comment.item === id,
  ).length
  if (count === 0) return null
  const label = plural(count, '{count} comment waiting', '{count} comments waiting')
  return (
    <span className="deck-comment-count" title={label}>
      <MessageSquare aria-hidden="true" />
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{label}</span>
    </span>
  )
}
