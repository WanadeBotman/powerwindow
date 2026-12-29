import { useMemo } from 'react'
import { span, useTween } from '../lib/motion'
import type { DaySim, Point, Run } from '../lib/planner'
import { DAY, duration, fmt } from '../lib/time'
import type { Slot } from '../lib/types'

const pc = (m: number) => `${(m / DAY) * 100}%`
// Keep the battery line clear of the track's top and bottom edges.
const y = (pct: number) => 8 + (100 - pct) * 0.84
const STEP = 5
const SAMPLES = DAY / STEP + 1

/** The battery level every 5 minutes, so any two days can morph into each other point by point. */
function sample(points: Point[]): number[] {
  const out: number[] = []
  let j = 0
  for (let i = 0; i < SAMPLES; i++) {
    const m = i * STEP
    while (j < points.length - 2 && points[j + 1].min < m) j++
    const a = points[j]
    const b = points[j + 1] ?? a
    const t = b.min === a.min ? 1 : Math.min(1, Math.max(0, (m - a.min) / (b.min - a.min)))
    out.push(a.pct + (b.pct - a.pct) * t)
  }
  return out
}

interface Props {
  outages: Slot[]
  sim: DaySim
  runs: Run[]
  nowMin: number | null
}

export function Timeline({ outages, sim, runs, nowMin }: Props) {
  const target = useMemo(() => sample(sim.points), [sim.points])
  const levels = useTween(target, 700)
  const line = levels.map((p, i) => `${i * STEP},${y(p).toFixed(2)}`).join(' ')

  return (
    <figure className="tl" aria-label="24-hour timeline of outages, battery charge and planned appliance runs">
      <div className="tl-track">
        {/* Blocks are keyed by position, so changing day or stage slides them to their new times. */}
        {outages.map((o, i) => (
          <div key={i} className="tl-off" style={span(o.start, o.end)} title={`No power ${fmt(o.start)}–${fmt(o.end)}`}>
            <span>
              {fmt(o.start)}–{fmt(o.end)}
            </span>
          </div>
        ))}
        {sim.outages
          .filter((o) => !o.covered)
          .map((o, i) => (
            <div
              key={i}
              className="tl-short"
              style={span(o.slot.start + o.runtimeMin, o.slot.end)}
              title={`Battery empty for ${duration(o.shortMin)}`}
            />
          ))}
        <svg className="tl-line" viewBox={`0 0 ${DAY} 100`} preserveAspectRatio="none" aria-hidden="true">
          <polyline points={line} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="tl-tag" style={{ top: `${y(levels[0])}%`, transform: levels[0] > 50 ? 'translateY(8px)' : 'translateY(-130%)' }}>
          Battery {Math.round(levels[0])}%
        </span>
        {nowMin !== null && (
          <div className="tl-now" style={{ left: pc(nowMin) }}>
            <span>Now</span>
          </div>
        )}
      </div>
      <div className="tl-runs">
        {runs.map((r) => (
          <div
            key={r.appliance.id}
            className="tl-run"
            style={span(r.start, r.end, 8)}
            title={`${r.appliance.name} ${fmt(r.start)}–${fmt(r.end)}`}
          >
            <span>{r.appliance.name}</span>
          </div>
        ))}
      </div>
      <div className="tl-hours" aria-hidden="true">
        {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
          <span key={h} style={{ left: pc(h * 60) }}>
            {String(h).padStart(2, '0')}:00
          </span>
        ))}
      </div>
      {/* Jakob's law: a chart legend, as people expect on any chart. */}
      <figcaption className="tl-key">
        <span className="k-on">Power on</span>
        <span className="k-off">Power off</span>
        <span className="k-bat">Battery level</span>
        {sim.outages.some((o) => !o.covered) && <span className="k-short">Battery empty</span>}
        {runs.length > 0 && <span className="k-run">Appliance run</span>}
      </figcaption>
    </figure>
  )
}
