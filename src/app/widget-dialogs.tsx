import { useDeferredValue, useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { type LabelColour } from '../shared/colours.js'
import { COLUMNS, findSpace } from '../shared/grid.js'
import type { IconName } from '../shared/icons.js'
import type { Height, Style } from '../shared/look.js'
import { ErrorMessage, useAction } from './action.js'
import {
  runCommand,
  type DashboardData,
  type DashboardInfo,
  type Widget,
  type WidgetType,
} from './api.js'
import { useCommand, useDeck } from './deck.js'
import { Dialog } from './dialog.js'
import { ColourPicker, Field } from './fields.js'
import { Segments } from './filter-group.js'
import { inSentence, t, type Message } from './language.js'
import { gallery, isModuleOff, moduleOfWidget, moduleTitle } from './modules.js'
import { IconSelect } from './page-icon.js'
import { initialValue, isComplete, SettingsFields, withoutBlanks } from './settings-form.js'
import { WidgetPicture } from './widget-content.js'
import { pictured, titleOf, WidgetGallery, type Shelf } from './widget-gallery.js'

type Values = Record<string, unknown>
const useWidgetTypes = () => useCommand<{ types: WidgetType[] }>('widget_types')

export function AddWidgetDialog({
  dashboard,
  onClose,
}: {
  dashboard: DashboardData
  onClose: () => void
}) {
  const { data, error } = useWidgetTypes()
  const [chosen, setChosen] = useState<WidgetType | null>(null)
  const [shelf, setShelf] = useState<Shelf>('suggested')
  const [search, setSearch] = useState('')

  function add(values: Saved, width: number) {
    const type = chosen!
    const { h } = type.defaultSize
    // Without a place, the deck finds one for the usual size.
    const position =
      width === type.defaultSize.w
        ? undefined
        : findSpace(
            dashboard.widgets.map(({ position }) => position),
            { w: width, h },
            COLUMNS.desktop,
          )
    return runCommand('widgets_add', {
      dashboard: dashboard.id,
      widgets: [{ type: type.type, ...values, ...(position && { position }) }],
    })
  }

  return (
    <Dialog
      title={
        chosen ? t('Add {widget}', { widget: inSentence(titleOf(chosen)) }) : t('Add a widget')
      }
      size="xl"
      onBack={chosen ? () => setChosen(null) : undefined}
      tools={
        !chosen && (
          <input
            type="search"
            className="pds-input deck-picker-search"
            aria-label={t('Search widgets')}
            placeholder={t('Search widgets')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        )
      }
      onClose={onClose}
    >
      {(close) =>
        chosen ? (
          <WidgetForm
            type={chosen}
            title=""
            look={{
              height: chosen.canFit ? 'fit' : 'fixed',
              style: chosen.defaultStyle,
              icon: null,
              colour: 'blue',
            }}
            settings={initialValue(chosen.settings) as Values}
            width={chosen.defaultSize.w}
            sizes
            action={t('Add to {name}', { name: dashboard.name })}
            save={add}
            close={close}
          />
        ) : (
          <>
            <ErrorMessage error={error} />
            {data && (
              <WidgetGallery
                types={data.types}
                shelf={shelf}
                onShelf={(shelf) => {
                  setShelf(shelf)
                  setSearch('')
                }}
                search={search}
                onChoose={setChosen}
              />
            )}
          </>
        )
      }
    </Dialog>
  )
}

export function EditWidgetDialog({
  widget,
  dashboards,
  onClose,
}: {
  widget: Widget
  dashboards: DashboardInfo[]
  onClose: () => void
}) {
  // The version being edited stays fixed, so a change made meanwhile is noticed when saving.
  const [{ id, type: name, version, title, settings, dashboard: home, position, ...look }] =
    useState(widget)
  const [dashboard, setDashboard] = useState(home)
  const { data, error } = useWidgetTypes()
  const type = data?.types.find((candidate) => candidate.type === name)
  const module = moduleOfWidget(name)

  return (
    <Dialog
      title={type ? t('Edit {name}', { name: title || titleOf(type) }) : t('Edit widget')}
      size={type || !data ? 'xl' : 'md'}
      onClose={onClose}
    >
      {(close) => (
        <>
          <ErrorMessage error={error} />
          {data && !type && (
            <p>
              {module && isModuleOff(module)
                ? t('{module} is turned off.', { module: moduleTitle(module) })
                : t('This widget’s module is no longer part of the deck.')}
            </p>
          )}
          {type && (
            <WidgetForm
              type={type}
              title={title}
              look={{
                height: look.height,
                style: look.style,
                icon: look.icon ?? null,
                colour: look.colour ?? 'blue',
              }}
              settings={settings}
              width={position.w}
              action={t('Save')}
              save={(values) => runCommand('widget_update', { id, version, dashboard, ...values })}
              close={close}
            >
              {dashboards.length > 1 && (
                <Field label={t('Dashboard')}>
                  {(field) => (
                    <select
                      id={field}
                      className="pds-input"
                      value={dashboard}
                      onChange={(event) => setDashboard(event.target.value)}
                    >
                      {dashboards.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              )}
            </WidgetForm>
          )}
        </>
      )}
    </Dialog>
  )
}

interface Look {
  height: Height
  style: Style
  icon: IconName | null
  colour: LabelColour
}
type Saved = { title: string; settings: Values } & Look

const STYLE_NAMES: Record<Style, Message> = {
  card: 'Box',
  highlight: 'Coloured box',
  plain: 'No box',
}
const HEIGHT_NAMES: Record<Height, Message> = {
  fit: 'Fit the content',
  fixed: 'Set by dragging its corner',
}
const optionsOf = <Value extends string>(names: Record<Value, Message>) =>
  Object.entries<Message>(names).map(([value, name]) => ({ value: value as Value, label: t(name) }))

function LookFields({
  look,
  canFit,
  onChange,
}: {
  look: Look
  canFit: boolean
  onChange: (look: Look) => void
}) {
  return (
    <fieldset className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <legend className="deck-form-heading pds-card-title">{t('Look')}</legend>
      <Field label={t('Icon')}>
        {(id) => (
          <IconSelect id={id} value={look.icon} onChange={(icon) => onChange({ ...look, icon })} />
        )}
      </Field>
      {look.icon && (
        <Part label={t('Icon colour')}>
          <ColourPicker
            label={t('Icon colour')}
            value={look.colour}
            onChange={(colour) => onChange({ ...look, colour })}
          />
        </Part>
      )}
      <Part label={t('Style')}>
        <Segments
          label={t('Style')}
          options={optionsOf(STYLE_NAMES)}
          value={look.style}
          onValueChange={(style) => onChange({ ...look, style })}
        />
      </Part>
      {canFit && (
        <Part label={t('Height')}>
          <Segments
            label={t('Height')}
            options={optionsOf(HEIGHT_NAMES)}
            value={look.height}
            onValueChange={(height) => onChange({ ...look, height })}
          />
        </Part>
      )}
    </fieldset>
  )
}

/** A name above a group of buttons, which has the name as its label too. */
function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid justify-items-start gap-2">
      <span className="pds-label" aria-hidden="true">
        {label}
      </span>
      {children}
    </div>
  )
}

/** In columns of a dashboard, which has twelve. */
const SIZES: Record<string, Message> = {
  3: 'Small',
  4: 'Medium|size',
  6: 'Wide',
  12: 'Full width',
}
const DELAY_MS = 300

function WidgetForm(props: {
  type: WidgetType
  title: string
  look: Look
  settings: Values
  /** How many columns wide it is, or will be. */
  width: number
  /** Whether the width can be chosen here. */
  sizes?: boolean
  action: string
  save: (values: Saved, width: number) => Promise<unknown>
  close: () => void
  /** Extra fields, shown last. */
  children?: ReactNode
}) {
  const { type } = props
  const [title, setTitle] = useState(props.title)
  const [settings, setSettings] = useState(props.settings)
  const [look, setLook] = useState(props.look)
  const [width, setWidth] = useState(props.width)
  const { refresh } = useDeck()
  const { busy, error, run } = useAction()
  const titleId = useId()
  const tidy = withoutBlanks(type.settings, settings)

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      await props.save({ title, settings: tidy, ...look }, width)
      await refresh()
      props.close()
    })
  }

  return (
    <form onSubmit={submit} className="deck-widget-form">
      <div className="deck-widget-fields">
        <div className="grid gap-2">
          <label htmlFor={titleId} className="pds-label">
            {t('Title')}
          </label>
          <input
            id={titleId}
            className="pds-input"
            maxLength={100}
            value={title}
            autoFocus
            aria-describedby={`${titleId}-hint`}
            onChange={(event) => setTitle(event.target.value)}
          />
          <p id={`${titleId}-hint`} className="pds-hint">
            {t('Shown above the widget. Leave empty for none.')}
          </p>
        </div>
        <SettingsFields schema={type.settings} values={settings} onChange={setSettings} />
        <LookFields look={look} canFit={type.canFit} onChange={setLook} />
        {props.children}
      </div>
      <section className="deck-widget-preview" aria-label={t('Preview')}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="pds-label">{t('Preview')}</h3>
          {props.sizes && (
            <Segments
              label={t('Width')}
              options={optionsOf(SIZES)}
              value={String(width)}
              onValueChange={(value) => setWidth(Number(value))}
            />
          )}
        </div>
        <Preview type={type} title={title} settings={tidy} look={look} width={width} />
        {props.sizes && <p className="pds-hint text-center">{t('You can resize it later.')}</p>}
      </section>
      <footer className="deck-widget-actions">
        <ErrorMessage error={error} />
        <button type="button" className="pds-button" onClick={props.close}>
          {t('Cancel')}
        </button>
        <button type="submit" className="pds-button pds-button-primary" disabled={busy}>
          {busy ? t('Saving…') : props.action}
        </button>
      </footer>
    </form>
  )
}

/** The widget as it will be, a moment after each change. */
function Preview({
  type,
  title,
  settings,
  look: { icon, ...look },
  width,
}: {
  type: WidgetType
  title: string
  settings: Values
  look: Look
  width: number
}) {
  const now = JSON.stringify(settings)
  const [typed, setTyped] = useState(now)
  useEffect(() => {
    const timer = setTimeout(() => setTyped(now), DELAY_MS)
    return () => clearTimeout(timer)
  }, [now])
  const later = JSON.parse(useDeferredValue(typed)) as Values
  const reason =
    gallery[type.type]?.noPreview ??
    (isComplete(type.settings, later) ? null : 'Fill in the settings to see it here.')
  return (
    <div className="deck-widget-stage" data-width={width}>
      {reason ? (
        <p className="pds-hint text-center">{t(reason)}</p>
      ) : (
        <WidgetPicture
          // A setting that broke it may have been put right.
          key={typed}
          fallback={<p className="pds-hint">{t('Fill in the settings to see it here.')}</p>}
          widget={pictured({
            type: type.type,
            title,
            settings: later,
            ...look,
            ...(icon && { icon }),
          })}
        />
      )}
    </div>
  )
}
