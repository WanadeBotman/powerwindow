import { DAY, gaps, merge } from './time'
import type { Appliance, Battery, Day, Slot } from './types'

export interface Point {
  min: number
  pct: number
}

export interface OutageResult {
  slot: Slot
  needWh: number
  startPct: number
  endPct: number
  covered: boolean
  /** Minutes the battery keeps the backup load running. Equals the outage length when covered. */
  runtimeMin: number
  shortMin: number
}

export interface DaySim {
  date: string
  points: Point[]
  outages: OutageResult[]
  startPct: number
  endPct: number
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))

/** Total watts of the appliances that run on backup power. */
export const backupLoad = (apps: Appliance[]) => apps.filter((a) => a.kind === 'backup').reduce((s, a) => s + Math.max(0, a.watts), 0)

/**
 * Steps a battery through one day. It charges at `chargeW` whenever the grid is on,
 * and drains at `loadW` during each outage until it reaches its reserve.
 * Returns the charge level at every change, ready to draw as a line.
 */
export function simulateDay(day: Day, battery: Battery, loadW: number, startPct = 100): DaySim {
  const cap = Math.max(0, battery.capacityWh)
  const floor = (cap * clamp(battery.reservePct, 0, 100)) / 100
  const rate = Math.max(0, battery.chargeW)
  let wh = (cap * clamp(startPct, 0, 100)) / 100
  let t = 0
  const pct = () => (cap ? (wh / cap) * 100 : 0)
  const points: Point[] = [{ min: 0, pct: pct() }]
  const outages: OutageResult[] = []

  const charge = (until: number) => {
    if (until <= t) return
    const room = cap - wh
    const gain = (rate * (until - t)) / 60
    if (room > 0 && gain > room) {
      points.push({ min: t + (room / rate) * 60, pct: 100 })
      wh = cap
    } else {
      wh = Math.min(cap, wh + gain)
    }
    t = until
    points.push({ min: t, pct: pct() })
  }

  for (const o of merge(day.outages)) {
    const s = Math.max(o.start, 0)
    const e = Math.min(o.end, DAY)
    if (e <= s) continue
    charge(s)
    const dur = e - s
    const need = (loadW * dur) / 60
    const avail = Math.max(0, wh - floor)
    const startP = pct()
    if (need <= avail) {
      wh -= need
      points.push({ min: e, pct: pct() })
      outages.push({ slot: { start: s, end: e }, needWh: need, startPct: startP, endPct: pct(), covered: true, runtimeMin: dur, shortMin: 0 })
    } else {
      const run = loadW > 0 ? (avail / loadW) * 60 : dur
      wh = Math.min(wh, floor)
      points.push({ min: s + run, pct: pct() }, { min: e, pct: pct() })
      outages.push({ slot: { start: s, end: e }, needWh: need, startPct: startP, endPct: pct(), covered: false, runtimeMin: run, shortMin: dur - run })
    }
    t = e
  }
  charge(DAY)
  return { date: day.date, points, outages, startPct: clamp(startPct, 0, 100), endPct: pct() }
}

/** Runs days back to back, so each one starts with the charge the last one ended on. */
export function simulateWeek(days: Day[], battery: Battery, loadW: number, startPct = 100): DaySim[] {
  let level = startPct
  return days.map((d) => {
    const sim = simulateDay(d, battery, loadW, level)
    level = sim.endPct
    return sim
  })
}

/** The largest backup load, in watts, that the battery carries through every outage in the given days. */
export function maxBackupLoad(days: Day[], battery: Battery, startPct = 100): number {
  if (!days.some((d) => d.outages.length)) return Infinity
  const ok = (w: number) => simulateWeek(days, battery, w, startPct).every((s) => s.outages.every((o) => o.covered))
  let lo = 0
  let hi = 20000
  if (ok(hi)) return hi
  for (let i = 0; i < 40 && hi - lo > 0.01; i++) {
    const mid = (lo + hi) / 2
    if (ok(mid)) lo = mid
    else hi = mid
  }
  // Snap the tiny shortfall the search leaves, so 199.99 W reads as 200 W.
  return Math.floor(lo + 0.05)
}

export interface Run {
  appliance: Appliance
  start: number
  end: number
}

export interface RunPlan {
  runs: Run[]
  unplaced: Appliance[]
}

/**
 * Finds a time for each flexible appliance while the grid is on.
 * The heaviest go first and appliances run one after another, never at the same time,
 * so the household doesn't trip its main breaker. A run must finish `bufferMin` before
 * the next outage, so a cycle isn't cut off if the outage starts early.
 */
export function planRuns(apps: Appliance[], outages: Slot[], opts: { from?: number; bufferMin?: number } = {}): RunPlan {
  const from = opts.from ?? 0
  const buffer = opts.bufferMin ?? 15
  const free = gaps(outages, from)
    .map((w) => ({ start: w.start, end: w.end < DAY ? w.end - buffer : w.end }))
    .filter((w) => w.end > w.start)
  const flex = apps
    .filter((a) => a.kind === 'flexible' && a.runMin > 0)
    .sort((a, b) => b.watts - a.watts || b.runMin - a.runMin)
  const runs: Run[] = []
  const unplaced: Appliance[] = []
  for (const a of flex) {
    const w = free.find((x) => x.end - x.start >= a.runMin)
    if (w) {
      runs.push({ appliance: a, start: w.start, end: w.start + a.runMin })
      w.start += a.runMin
    } else {
      unplaced.push(a)
    }
  }
  runs.sort((x, y) => x.start - y.start)
  return { runs, unplaced }
}
