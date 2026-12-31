/** @vitest-environment jsdom */
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { artifactSchema, type Artifact } from '../src/schema.js'
import { ArtifactRenderer } from '../src/ui/artifact-renderer.js'

const env = { id: 'c', title: 'Sales', version: 1, createdAt: '2026-12-31T00:00:00Z' }
const points = [
  { label: 'Mon', value: 10 },
  { label: 'Tue', value: 40 },
]

describe('ChartArtifact', () => {
  it('draws bars from zero, with each value written', () => {
    const chart: Artifact = { ...env, kind: 'chart', chart: 'bar', points, unit: 'orders' }
    render(<ArtifactRenderer artifact={chart} />)
    expect(screen.getAllByTestId('chart-bar').map((one) => one.style.width)).toEqual([
      '25%',
      '100%',
    ])
    expect(screen.getByText('10 orders')).toBeInTheDocument()
  })

  it('writes the value of the point under the pointer, and the last one otherwise', () => {
    const { container } = render(
      <ArtifactRenderer artifact={{ ...env, kind: 'chart', chart: 'line', points }} />,
    )
    const readout = () => container.querySelector('p')?.textContent
    expect(readout()).toBe('Tue40')
    fireEvent.pointerEnter(screen.getAllByTestId('chart-column')[0]!)
    expect(readout()).toBe('Mon10')
  })

  it('takes a negative value in a line and not in a bar', () => {
    const below = [{ label: 'Mon', value: -1 }]
    const parse = (chart: string) =>
      artifactSchema.safeParse({ ...env, kind: 'chart', chart, points: below }).success
    expect(parse('line')).toBe(true)
    expect(parse('bar')).toBe(false)
  })
})
