import { locale, plural, t } from './language.js'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

export interface Point {
  label: string
  value: number
  /** When it was. If every point has one, they are spaced by time. */
  at?: number
}

const AXIS_LABEL_WIDTH = 7
const PADDING = { top: 12, right: 12, bottom: 24 }

const format = (value: number, unit = '') =>
  value.toLocaleString(locale(), { maximumFractionDigits: 10 }) + (unit && ` ${unit}`)
const formatTick = (value: number) =>
  value.toLocaleString(
    locale(),
    Math.abs(value) >= 10_000 ? { notation: 'compact' } : { maximumFractionDigits: 10 },
  )

export function Chart({
  kind,
  unit,
  points,
  reach = [],
}: {
  kind: 'bar' | 'line'
  unit: string
  points: Point[]
  /** Numbers that the scale of a line must include. */
  reach?: number[]
}) {
  if (points.length === 0) return <p className="pds-hint">{t('This chart has no points yet.')}</p>
  return kind === 'line' ? (
    <LineChart points={points} unit={unit} reach={reach} />
  ) : (
    <BarChart points={points} unit={unit} />
  )
}

function BarChart({ points, unit }: { points: Point[]; unit: string }) {
  const values = points.map(({ value }) => value)
  const low = Math.min(0, ...values)
  const span = Math.max(0, ...values) - low || 1
  return (
    <ul className="grid gap-3">
      {points.map(({ label, value }, index) => (
        <li key={index} className="grid gap-1">
          <span className="flex justify-between gap-3">
            <span className="min-w-0 break-words">{label}</span>
            <span className="pds-label shrink-0">{format(value, unit)}</span>
          </span>
          <span className="deck-bar-track" aria-hidden="true">
            <span
              className="deck-bar"
              data-negative={value < 0 || undefined}
              style={{
                left: `${((Math.min(0, value) - low) / span) * 100}%`,
                width: `${(Math.abs(value) / span) * 100}%`,
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Round numbers that cover the values, about four of them. */
function ticksFor(values: number[]): number[] {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const rough = (high - low || Math.abs(high) || 1) / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((size) => size * power).find((size) => size >= rough)!
  const first = Math.floor(low / step)
  const last = Math.max(Math.ceil(high / step), first + 1)
  // Rounding removes errors such as 0.30000000000000004.
  return Array.from({ length: last - first + 1 }, (_, index) =>
    Number(((first + index) * step).toPrecision(12)),
  )
}

function LineChart({ points, unit, reach }: { points: Point[]; unit: string; reach: number[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      setSize({ width, height })
    })
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])

  const ticks = ticksFor([...points.map(({ value }) => value), ...reach])
  const low = ticks[0]!
  const high = ticks.at(-1)!
  const left = Math.max(...ticks.map((tick) => formatTick(tick).length)) * AXIS_LABEL_WIDTH + 12
  const right = size.width - PADDING.right
  const bottom = size.height - PADDING.bottom
  const last = points.length - 1
  const from = points[0]!.at ?? 0
  const span = (points[last]!.at ?? 0) - from
  const timed = span > 0 && points.every(({ at }) => at !== undefined)
  /** How far along each point is, from 0 to 1. */
  const along = (index: number) => (timed ? (points[index]!.at! - from) / span : index / last)
  const x = (index: number) =>
    last === 0 ? (left + right) / 2 : left + along(index) * (right - left)
  const y = (value: number) => bottom - ((value - low) / (high - low)) * (bottom - PADDING.top)
  // The chart can lose points while one is chosen.
  const shown = active === null ? null : Math.min(active, last)
  const marked = shown ?? last

  function point(event: PointerEvent) {
    const across = event.clientX - box.current!.getBoundingClientRect().left
    let nearest = 0
    for (let index = 1; index <= last; index++) {
      if (Math.abs(x(index) - across) < Math.abs(x(nearest) - across)) nearest = index
    }
    setActive(nearest)
  }

  function handleKey(event: KeyboardEvent) {
    const next = { ArrowLeft: marked - 1, ArrowRight: marked + 1, Home: 0, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(Math.max(0, Math.min(last, next)))
  }

  return (
    <div
      ref={box}
      className="deck-chart"
      tabIndex={0}
      role="group"
      aria-label={plural(
        points.length,
        'Line chart of one point.',
        'Line chart of {count} points. Use the arrow keys to read them.',
      )}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => setActive(null)}
      onKeyDown={handleKey}
      onBlur={() => setActive(null)}
    >
      {size.width > 0 && (
        <svg width={size.width} height={size.height} aria-hidden="true">
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="deck-chart-grid" x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
              <text x={left - 8} y={y(tick)} dy="0.35em" textAnchor="end">
                {formatTick(tick)}
              </text>
            </g>
          ))}
          <foreignObject x={left} y={bottom + 4} width={Math.max(0, right - left)} height={20}>
            <div className="flex justify-between gap-3">
              <span className="truncate">{points[0]!.label}</span>
              {last > 0 && <span className="truncate">{points[last]!.label}</span>}
            </div>
          </foreignObject>
          {shown !== null && (
            <line
              className="deck-chart-cross"
              x1={x(shown)}
              x2={x(shown)}
              y1={PADDING.top}
              y2={bottom}
            />
          )}
          <polyline
            className="deck-chart-line"
            points={points.map(({ value }, index) => `${x(index)},${y(value)}`).join(' ')}
          />
          <circle className="deck-chart-dot" cx={x(marked)} cy={y(points[marked]!.value)} r={5} />
        </svg>
      )}
      <p
        className="deck-chart-tip"
        role="status"
        hidden={shown === null}
        style={x(marked) > (left + right) / 2 ? { left } : { right: PADDING.right }}
      >
        {shown !== null && (
          <>
            <strong>{format(points[shown]!.value, unit)}</strong> {points[shown]!.label}
          </>
        )}
      </p>
      <table className="sr-only">
        <tbody>
          {points.map(({ label, value }, index) => (
            <tr key={index}>
              <th scope="row">{label}</th>
              <td>{format(value, unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
