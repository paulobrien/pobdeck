import { inSentence, plural, t, translate, type Message } from './language.js'
import { FilterGroup } from './filter-group.js'
import { useState, type CSSProperties, type FormEvent } from 'react'
import {
  contrastProblems,
  THEME_COLOURS,
  type ColourName,
  type Colours,
  type Corners,
  type CustomTheme,
} from '../shared/theme.js'
import { ErrorMessage, useAction } from './action.js'
import { runCommand, type Theme } from './api.js'
import { tokensFor } from './appearance.js'
import { Dialog } from './dialog.js'
import { Field } from './fields.js'

const NAMES: Record<ColourName, Message> = {
  background: 'Background',
  surface: 'Surface',
  panel: 'Panel',
  text: 'Text|colour',
  secondaryText: 'Secondary text',
  primary: 'Primary|colour',
  primaryText: 'Primary text',
  border: 'Border',
}
const COLOUR_NAMES = Object.keys(THEME_COLOURS) as ColourName[]
const MODES = { light: 'Light', dark: 'Dark' } as const
type Mode = keyof typeof MODES

const isColour = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

const FORMAT = 'pobdeck-theme-1'

export const themeFile = (theme: CustomTheme) =>
  new Blob([JSON.stringify({ format: FORMAT, ...theme }, null, 2)], { type: 'application/json' })

/** Takes only the parts of a theme from a file, as anyone could have written it. */
export function readThemeFile(text: string): CustomTheme {
  const refuse = () => new Error(t('This is not a theme file from a BotDeck.'))
  let file: Record<string, unknown>
  try {
    file = JSON.parse(text)
  } catch {
    throw refuse()
  }
  if (file?.format !== FORMAT) throw refuse()
  const colours = (mode: Mode) => {
    const values = file[mode] as Record<string, unknown> | undefined
    return Object.fromEntries(
      COLOUR_NAMES.map((name) => {
        const value = values?.[name]
        if (!isColour(value))
          throw new Error(
            t(
              mode === 'light'
                ? 'The theme file has no light colour for {name}.'
                : 'The theme file has no dark colour for {name}.',
              { name: t(NAMES[name]) },
            ),
          )
        return [name, value]
      }),
    ) as Colours
  }
  return {
    name: String(file.name ?? '').slice(0, 50),
    corners: file.corners === 'square' ? 'square' : 'round',
    light: colours('light'),
    dark: colours('dark'),
  }
}

/** Makes a new theme, or changes `target`. */
export function ThemeEditor({
  start,
  target: opened,
  onSaved,
  onClose,
}: {
  start: CustomTheme
  target?: Theme
  onSaved: (id: string) => Promise<void>
  onClose: () => void
}) {
  // The version being edited stays fixed, so a change made meanwhile is noticed when saving.
  const [target] = useState(opened)
  const [theme, setTheme] = useState(start)
  const [mode, setMode] = useState<Mode>('light')
  const { busy, error, run } = useAction()
  const colours = theme[mode]

  const setColour = (name: ColourName, value: string) =>
    setTheme((latest) => ({ ...latest, [mode]: { ...latest[mode], [name]: value } }))

  const problemsIn = (checked: Mode) => {
    const values = theme[checked]
    const wrong = COLOUR_NAMES.filter((name) => !isColour(values[name]))
    if (wrong.length > 0)
      return wrong.map((name) =>
        t('{colour} should look like #1a2b3c.', { colour: t(NAMES[name]) }),
      )
    return contrastProblems(values).map(({ front, back, ratio, needed }) =>
      t('{front} is hard to see on {back}. The contrast is {ratio}, and needs to be {needed}.', {
        front: t(NAMES[front]),
        back: inSentence(t(NAMES[back])),
        ratio,
        needed,
      }),
    )
  }
  const problems = { light: problemsIn('light'), dark: problemsIn('dark') }
  const readable = problems.light.length + problems.dark.length === 0

  function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    void run(async () => {
      const saved = await runCommand<{ theme: Theme }>('theme_edit', {
        ...(target
          ? { action: 'update', id: target.id, version: target.version }
          : { action: 'add' }),
        ...theme,
      })
      await onSaved(saved.theme.id)
      close()
    })
  }

  return (
    <Dialog title={t(target ? 'Edit theme' : 'New theme')} onClose={onClose}>
      {(close) => (
        <form onSubmit={(event) => submit(event, close)} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Name')}>
              {(id) => (
                <input
                  id={id}
                  className="pds-input"
                  required
                  maxLength={50}
                  value={theme.name}
                  onChange={({ target }) => setTheme({ ...theme, name: target.value })}
                />
              )}
            </Field>
            <Field label={t('Corners')}>
              {(id) => (
                <select
                  id={id}
                  className="pds-input"
                  value={theme.corners}
                  onChange={({ target }) =>
                    setTheme({ ...theme, corners: target.value as Corners })
                  }
                >
                  <option value="round">{t('Round')}</option>
                  <option value="square">{t('Square')}</option>
                </select>
              )}
            </Field>
          </div>
          <FilterGroup
            label={t('Colours for')}
            value={mode}
            onValueChange={setMode}
            options={(Object.keys(MODES) as Mode[]).map((name) => ({
              value: name,
              label:
                problems[name].length > 0
                  ? plural(
                      problems[name].length,
                      '{name} ({count} to fix)',
                      '{name} ({count} to fix)',
                      { name: t(MODES[name]) },
                    )
                  : t(MODES[name]),
            }))}
          />
          <Sample colours={colours} corners={theme.corners} mode={mode} />
          <ul className="grid gap-4 sm:grid-cols-2">
            {COLOUR_NAMES.map((name) => (
              <li key={name}>
                <Field label={t(NAMES[name])}>
                  {(id) => (
                    <>
                      <span className="flex items-center gap-2">
                        <input
                          type="color"
                          className="deck-colour-input"
                          aria-label={t('Pick {colour}', { colour: inSentence(t(NAMES[name])) })}
                          value={isColour(colours[name]) ? colours[name] : start[mode][name]}
                          onChange={({ target }) => setColour(name, target.value)}
                        />
                        <input
                          id={id}
                          className="pds-input font-mono"
                          required
                          maxLength={7}
                          spellCheck={false}
                          aria-describedby={`${id}-hint`}
                          value={colours[name]}
                          onChange={({ target }) => setColour(name, target.value.trim())}
                        />
                      </span>
                      <span id={`${id}-hint`} className="pds-hint">
                        {translate(THEME_COLOURS[name])}
                      </span>
                    </>
                  )}
                </Field>
              </li>
            ))}
          </ul>
          <div role="status">
            {!readable && (
              <ul className="deck-panel grid gap-1">
                {(Object.keys(MODES) as Mode[]).flatMap((name) =>
                  problems[name].map((problem) => (
                    <li key={name + problem}>
                      <strong>{t(MODES[name])}</strong> · {problem}
                    </li>
                  )),
                )}
              </ul>
            )}
          </div>
          <ErrorMessage error={error} />
          <button
            type="submit"
            className="pds-button pds-button-primary justify-self-start"
            disabled={busy || !readable}
          >
            {busy ? t('Saving…') : t(target ? 'Save' : 'Save and use')}
          </button>
        </form>
      )}
    </Dialog>
  )
}

/** A small piece of a deck in the theme's colours. The dialog keeps its own, so it stays readable. */
function Sample({ colours, corners, mode }: { colours: Colours; corners: Corners; mode: Mode }) {
  const valid = Object.fromEntries(tokensFor(colours).filter(([, value]) => value !== ''))
  return (
    <div
      className={`deck-theme-sample ${mode === 'dark' ? 'dark' : ''}`}
      data-theme="fun"
      data-corners={corners}
      style={valid as CSSProperties}
      aria-hidden="true"
    >
      <div className="pds-card grid gap-3">
        <p className="pds-card-title">{t('A widget')}</p>
        <p>
          {t('Main text.')} <span className="pds-hint">{t('Secondary text.')}</span>
        </p>
        <p className="deck-panel">{t('A panel')}</p>
        <p>
          <span className="pds-button pds-button-primary">{t('Main button')}</span>
        </p>
      </div>
    </div>
  )
}
