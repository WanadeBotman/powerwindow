import { describe, expect, it } from 'vitest'
import { backupLoad, maxBackupLoad, planRuns, simulateDay, simulateWeek } from './planner'
import type { Appliance, Battery, Day } from './types'

const battery: Battery = { capacityWh: 1000, reservePct: 20, chargeW: 400 }
const day = (outages: [number, number][], date = '2026-12-29'): Day => ({ date, outages: outages.map(([start, end]) => ({ start, end })) })
const app = (name: string, watts: number, kind: Appliance['kind'], runMin = 0): Appliance => ({ id: name, name, watts, kind, runMin })

describe('simulateDay', () => {
  it('covers an outage the battery can carry', () => {
    // 200 W for 2 h = 400 Wh, and 800 Wh is usable above the 20% reserve
    const sim = simulateDay(day([[600, 720]]), battery, 200)
    expect(sim.outages[0].covered).toBe(true)
    expect(sim.outages[0].endPct).toBeCloseTo(60)
    expect(sim.endPct).toBe(100)
  })

  it('reports when and by how much the battery falls short', () => {
    // 400 W uses the 800 usable Wh in 2 h, leaving the last 30 min of a 2.5 h outage uncovered
    const r = simulateDay(day([[600, 750]]), battery, 400).outages[0]
    expect(r.covered).toBe(false)
    expect(r.runtimeMin).toBeCloseTo(120)
    expect(r.shortMin).toBeCloseTo(30)
    expect(r.endPct).toBeCloseTo(20)
  })

  it('only partly recharges when outages are close together', () => {
    // First outage drains 400 Wh, the 60 min gap puts back 400 Wh, so the second starts full again
    const sim = simulateDay(day([[600, 720], [780, 900]]), battery, 200)
    expect(sim.outages[1].startPct).toBeCloseTo(100)
    // With a 30 min gap only 200 Wh comes back
    const tight = simulateDay(day([[600, 720], [750, 870]]), battery, 200)
    expect(tight.outages[1].startPct).toBeCloseTo(80)
  })

  it('marks the moment the battery reaches full', () => {
    const sim = simulateDay(day([[0, 120]]), battery, 200)
    // Down to 60% at 02:00, then 400 Wh back at 400 W takes 60 min
    expect(sim.points).toContainEqual({ min: 180, pct: 100 })
  })

  it('handles a day with no outages and an empty battery', () => {
    const sim = simulateDay(day([]), { capacityWh: 0, reservePct: 0, chargeW: 0 }, 100)
    expect(sim.outages).toEqual([])
    expect(sim.endPct).toBe(0)
  })
})

describe('simulateWeek', () => {
  it('starts each day where the last one ended', () => {
    const noCharge = { ...battery, chargeW: 0 }
    const [a, b] = simulateWeek([day([[1200, 1320]]), day([[600, 720]], '2026-12-30')], noCharge, 100)
    expect(b.startPct).toBeCloseTo(a.endPct)
    expect(b.endPct).toBeCloseTo(60)
  })
})

describe('maxBackupLoad', () => {
  it('finds the load that just fits the longest outage', () => {
    // 800 usable Wh over 4 h = 200 W
    expect(maxBackupLoad([day([[600, 840]])], battery)).toBe(200)
  })
  it('is unlimited without outages', () => {
    expect(maxBackupLoad([day([])], battery)).toBe(Infinity)
  })
})

describe('backupLoad', () => {
  it('adds up only the appliances on backup', () => {
    expect(backupLoad([app('Router', 15, 'backup'), app('TV', 80, 'backup'), app('Oven', 2000, 'flexible', 60)])).toBe(95)
  })
})

describe('planRuns', () => {
  const outages = day([[480, 630], [960, 1110]]).outages

  it('runs the heaviest appliance first and never two at once', () => {
    const plan = planRuns([app('Washer', 500, 'flexible', 90), app('Oven', 2000, 'flexible', 60)], outages)
    expect(plan.runs.map((r) => [r.appliance.name, r.start, r.end])).toEqual([
      ['Oven', 0, 60],
      ['Washer', 60, 150],
    ])
  })

  it('finishes before the next outage, with a buffer', () => {
    const plan = planRuns([app('Dishwasher', 1200, 'flexible', 120)], outages, { from: 360 })
    // 06:00 to the 08:00 outage leaves 120 min, minus a 15 min buffer, so it moves to 10:30
    expect(plan.runs[0].start).toBe(630)
  })

  it('reports appliances that do not fit anywhere', () => {
    const plan = planRuns([app('Geyser', 3000, 'flexible', 600)], outages, { from: 1200 })
    expect(plan.runs).toEqual([])
    expect(plan.unplaced.map((a) => a.name)).toEqual(['Geyser'])
  })

  it('ignores backup appliances', () => {
    expect(planRuns([app('Router', 15, 'backup')], outages).runs).toEqual([])
  })
})
