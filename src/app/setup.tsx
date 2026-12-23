import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { SettingState, SetupStatus, SignInState } from '../shared/setup.js'
import { rich, t } from './language.js'
import { mount } from './mount.js'

const Code = ({ children }: { children: string }) => <code className="font-mono">{children}</code>

const SETTING: Record<SettingState, (looksLike: ReactNode) => ReactNode> = {
  ok: () => t('Set, and in the right format.'),
  missing: () => t('Not set yet.'),
  malformed: (looksLike) => (
    <>
      {t('Set, but not in the right format.')} {looksLike}
    </>
  ),
}

const SIGN_IN: Record<SignInState, () => ReactNode> = {
  ok: () => t('You are signed in and the deck is ready.'),
  missing: () =>
    t(
      'This page was not opened through Access. Check that the Access application covers this exact address, then open it in a private window. You should be asked to sign in.',
    ),
  unchecked: () =>
    t('You came through Access. The deck can check your sign-in once both secrets are set.'),
  wrong_audience: () =>
    rich(
      'You signed in, but {secret} belongs to a different Access application. Copy the Audience tag from the one that protects this address.',
      { secret: <Code>ACCESS_AUD</Code> },
    ),
  wrong_team: () =>
    rich(
      'You signed in, but {secret} is a different team’s. Copy the team domain from Zero Trust, under Settings.',
      { secret: <Code>ACCESS_TEAM_DOMAIN</Code> },
    ),
  expired: () => t('Your sign-in has run out. Reload this page to sign in again.'),
  invalid: () =>
    t(
      'The sign-in could not be verified, or has no email address. Sign out of Access, then reload this page.',
    ),
  unavailable: () =>
    rich(
      'The deck could not load your team’s signing keys. Check the spelling of {secret}. If it is right, try again in a few minutes.',
      { secret: <Code>ACCESS_TEAM_DOMAIN</Code> },
    ),
}

function Check({ done, name, children }: { done: boolean; name: string; children: ReactNode }) {
  return (
    <li className="grid gap-1">
      <span className="deck-label" data-colour={done ? 'green' : 'amber'}>
        <strong>{name}</strong>
        <span className="sr-only">{` (${t(done ? 'done' : 'needs attention')})`}</span>
      </span>
      <span>{children}</span>
    </li>
  )
}

function SetupGuide() {
  const [status, setStatus] = useState<SetupStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const check = useCallback(async () => {
    setBusy(true)
    try {
      const response = await fetch('/setup/status')
      if (!response.ok) throw new Error()
      setStatus((await response.json()) as SetupStatus)
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }, [])
  useEffect(() => void check(), [check])

  const ready = status?.signIn === 'ok'
  return (
    <main className="mx-auto grid max-w-2xl gap-8 p-4 sm:p-8">
      <header>
        <h1 className="deck-page-title">{t('Set up your deck')}</h1>
        <p className="mt-4">
          {t(
            'This deck is locked until Cloudflare Access protects it and it can check your sign-in. It shows no data until then.',
          )}
        </p>
      </header>

      <section className="pds-card pds-card-lg grid gap-4" aria-busy={busy}>
        <h2 className="pds-card-title">{t('Where you are')}</h2>
        {status && (
          <div role="status">
            <ul className="grid gap-4">
              <Check done={status.teamDomain === 'ok'} name={t('Team domain')}>
                {SETTING[status.teamDomain](
                  rich('It should look like {example}.', {
                    example: <Code>your-team.cloudflareaccess.com</Code>,
                  }),
                )}
              </Check>
              <Check done={status.audience === 'ok'} name={t('Audience tag')}>
                {SETTING[status.audience](t('It should be 64 letters and numbers.'))}
              </Check>
              <Check done={ready || status.signIn === 'unchecked'} name={t('Sign-in')}>
                {SIGN_IN[status.signIn]()}
              </Check>
            </ul>
          </div>
        )}
        {failed && (
          <p className="pds-alert pds-tone-destructive" role="alert">
            {t('The deck did not answer. Reload this page, and sign in if you are asked to.')}
          </p>
        )}
        {ready ? (
          <a className="pds-button pds-button-primary justify-self-start" href="/">
            {t('Open your deck')}
          </a>
        ) : (
          <button
            type="button"
            className="pds-button pds-button-outline justify-self-start"
            disabled={busy}
            onClick={() => void check()}
          >
            {t(busy ? 'Checking…' : 'Check again')}
          </button>
        )}
      </section>

      <section className="pds-card pds-card-lg grid gap-4">
        <h2 className="pds-card-title">{t('Steps')}</h2>
        <ol className="grid list-decimal gap-4 pl-6">
          <li>
            {rich(
              'In the Cloudflare dashboard, open this Worker’s {access} tab. Choose {protect} and {traffic}, with {account} as the policy, so that only members of your account can sign in. Do not allow a shared email domain such as gmail.com.',
              {
                access: <strong>Access</strong>,
                protect: <strong>Protect this Worker behind Access</strong>,
                traffic: <strong>All traffic</strong>,
                account: <strong>Cloudflare account</strong>,
              },
            )}
          </li>
          <li>
            {rich(
              'In {zeroTrust}, open {controls}, then {applications}, and edit the new application. Under {advanced}, turn on {oauth} so that agents can sign in, and add the redirect addresses of the agents you use. The README lists them.',
              {
                zeroTrust: <strong>Zero Trust</strong>,
                controls: <strong>Access controls</strong>,
                applications: <strong>Applications</strong>,
                advanced: <strong>Advanced settings</strong>,
                oauth: <strong>Managed OAuth</strong>,
              },
            )}
          </li>
          <li>
            {rich(
              'Back on the Worker, open {settings}, then {variables}. Add two secrets: {team}, such as {example}, and {audience}, the Audience (AUD) tag. The team domain is shown on the main {workers} page. The tag is on the {additional} tab of the Access application.',
              {
                settings: <strong>Settings</strong>,
                variables: <strong>Variables and Secrets</strong>,
                team: <Code>ACCESS_TEAM_DOMAIN</Code>,
                example: <Code>your-team.cloudflareaccess.com</Code>,
                audience: <Code>ACCESS_AUD</Code>,
                workers: <strong>Workers & Pages</strong>,
                additional: <strong>Additional settings</strong>,
              },
            )}
          </li>
          <li>{t('Reload this page and sign in.')}</li>
        </ol>
      </section>
    </main>
  )
}

void mount(<SetupGuide />)
