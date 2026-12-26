import type { ReactNode } from 'react'
import type { Widget } from './api.js'
import { Boundary } from './boundary.js'
import { Heading } from './icons.js'
import { t } from './language.js'
import { isModuleOff, moduleOfWidget, moduleTitle, ownTitles, widgetComponents } from './modules.js'

/** A widget's title and what it shows, for inside its box. */
export function WidgetContent({ widget, fallback }: { widget: Widget; fallback?: ReactNode }) {
  const Component = widgetComponents[widget.type]
  const module = moduleOfWidget(widget.type)
  return (
    <>
      {widget.title && !ownTitles.has(widget.type) && (
        <Heading icon={widget.icon} colour={widget.colour}>
          {widget.title}
        </Heading>
      )}
      <div className="deck-widget-body">
        <div className="deck-widget-content">
          {module && isModuleOff(module) ? (
            <p className="pds-hint">
              {t('{module} is turned off.', { module: moduleTitle(module) })}{' '}
              <a href="#/settings/general" className="deck-link">
                {t('Turn it on in Settings')}
              </a>
            </p>
          ) : Component ? (
            <Boundary {...(fallback !== undefined && { fallback })}>
              <Component widget={widget} />
            </Boundary>
          ) : (
            <p className="pds-hint">{t('This widget’s module is no longer part of the deck.')}</p>
          )}
        </div>
      </div>
    </>
  )
}

/** A widget as it looks on a dashboard, only to look at. */
export function WidgetPicture({ widget, fallback }: { widget: Widget; fallback: ReactNode }) {
  return (
    <div
      className="deck-widget pds-card"
      data-height={widget.height}
      data-style={widget.style}
      inert
      aria-hidden="true"
    >
      <WidgetContent widget={widget} fallback={fallback} />
    </div>
  )
}
