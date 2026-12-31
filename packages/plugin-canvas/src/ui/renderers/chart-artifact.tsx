import { useState } from 'react'

import type { ArtifactRendererProps } from './types.js'

type Chart = ArtifactRendererProps<'chart'>['artifact']

const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
const written = (value: number, unit: string | undefined) =>
  unit === undefined ? format.format(value) : `${format.format(value)} ${unit}`

/** One row for each point, with its value beside it, so nothing depends on pointing at a bar. */
function Bars({ points, unit }: Pick<Chart, 'points' | 'unit'>) {
  const most = Math.max(...points.map((one) => one.value), 0) || 1
  return (
    <dl className="grid grid-cols-[minmax(0,auto)_minmax(4rem,1fr)_auto] items-center gap-x-3 gap-y-2 text-sm">
      {points.map(({ label, value }, index) => (
        <div key={index} className="contents">
          <dt className="truncate text-muted-foreground" title={label}>
            {label}
          </dt>
          <dd aria-hidden="true" className="h-3">
            <div
              data-testid="chart-bar"
              className="h-full rounded-r bg-primary"
              style={{ width: `${(value / most) * 100}%` }}
            />
          </dd>
          <dd className="text-right tabular-nums">{written(value, unit)}</dd>
        </div>
      ))}
    </dl>
  )
}

/** The points in order, joined by straight lines. The value under the pointer is written above. */
function Line({ points, unit }: Pick<Chart, 'points' | 'unit'>) {
  const [pointed, setPointed] = useState<number>()
  const values = points.map((one) => one.value)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const x = (index: number) => (points.length === 1 ? 50 : (index / (points.length - 1)) * 100)
  const y = (value: number) => (high === low ? 50 : 100 - ((value - low) / (high - low)) * 100)
  const at = pointed ?? points.length - 1
  const shown = points[at]
  if (shown === undefined) return null
  return (
    <div className="grid gap-2 text-sm">
      <p className="flex justify-between gap-3">
        <span className="truncate text-muted-foreground">{shown.label}</span>
        <span className="tabular-nums">{written(shown.value, unit)}</span>
      </p>
      <div className="flex gap-2">
        <div className="relative h-32 flex-1" onPointerLeave={() => setPointed(undefined)}>
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 h-full w-full overflow-visible text-primary"
          >
            <polyline
              points={values.map((value, index) => `${x(index)},${y(value)}`).join(' ')}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-background"
            style={{ left: `${x(at)}%`, top: `${y(shown.value)}%` }}
          />
          <div aria-hidden="true" className="absolute inset-0 flex">
            {points.map((_, index) => (
              <span
                key={index}
                data-testid="chart-column"
                className="flex-1"
                onPointerEnter={() => setPointed(index)}
              />
            ))}
          </div>
        </div>
        {high === low ? null : (
          <div
            aria-hidden="true"
            className="flex flex-col justify-between text-right text-xs text-muted-foreground tabular-nums"
          >
            <span>{format.format(high)}</span>
            <span>{format.format(low)}</span>
          </div>
        )}
      </div>
      <p aria-hidden="true" className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span className="truncate">{points[0]?.label}</span>
        <span className="truncate">{points.length > 1 ? points.at(-1)?.label : null}</span>
      </p>
      <table className="sr-only">
        <tbody>
          {points.map(({ label, value }, index) => (
            <tr key={index}>
              <th scope="row">{label}</th>
              <td>{written(value, unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** ChartArtifact: one series, as bars to compare or as a line over time. */
export function ChartArtifact({ artifact }: ArtifactRendererProps<'chart'>) {
  const { chart, points, unit } = artifact
  return (
    <div data-testid="chart-artifact" data-chart={chart} className="p-3">
      {chart === 'bar' ? (
        <Bars points={points} unit={unit} />
      ) : (
        <Line points={points} unit={unit} />
      )}
    </div>
  )
}
