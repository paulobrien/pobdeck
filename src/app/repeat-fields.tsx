import type { Repeat, Unit } from '../shared/dates.js'
import { Field, WeekdayPicker } from './fields.js'
import { t, type Message } from './language.js'

export type RepeatChoice = Omit<Repeat, 'from'>

const UNITS: Record<Unit, Message> = {
  day: 'Daily',
  week: 'Weekly',
  month: 'Monthly',
  year: 'Yearly',
}

const HOW_MANY: Record<Unit, Message> = {
  day: 'Every how many days',
  week: 'Every how many weeks',
  month: 'Every how many months',
  year: 'Every how many years',
}

/** How often something repeats, or never. */
export function RepeatFields({
  repeat,
  onChange,
}: {
  repeat: RepeatChoice | null
  onChange: (repeat: RepeatChoice | null) => void
}) {
  return (
    <div className="grid gap-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Repeat')}>
          {(id) => (
            <select
              id={id}
              className="pds-input"
              value={repeat?.unit ?? ''}
              onChange={(event) =>
                onChange(
                  event.target.value === ''
                    ? null
                    : {
                        every: repeat?.every ?? 1,
                        unit: event.target.value as Unit,
                        weekdays: [],
                      },
                )
              }
            >
              <option value="">{t('Never')}</option>
              {(Object.keys(UNITS) as Unit[]).map((unit) => (
                <option key={unit} value={unit}>
                  {t(UNITS[unit])}
                </option>
              ))}
            </select>
          )}
        </Field>
        {repeat && (
          <Field label={t(HOW_MANY[repeat.unit])}>
            {(id) => (
              <input
                id={id}
                type="number"
                className="pds-input"
                required
                min={1}
                max={365}
                value={repeat.every || ''}
                onChange={(event) => onChange({ ...repeat, every: Number(event.target.value) })}
              />
            )}
          </Field>
        )}
      </div>
      {repeat?.unit === 'week' && (
        <fieldset>
          <legend className="pds-label mb-2">{t('On these days')}</legend>
          <WeekdayPicker
            chosen={repeat.weekdays}
            onChange={(weekdays) => onChange({ ...repeat, weekdays })}
          />
          <p className="pds-hint mt-2">{t('Choose none to use the weekday of its date.')}</p>
        </fieldset>
      )}
    </div>
  )
}
