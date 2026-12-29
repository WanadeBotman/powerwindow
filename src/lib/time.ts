import type { AreaDay, Day, Slot } from './types'

export const DAY = 1440
const TZ = 'Africa/Johannesburg'

/** "07:30" -> 450 */
export function toMin(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!m) throw new Error(`Invalid time: "${hhmm}"`)
  return Number(m[1]) * 60 + Number(m[2])
}

/** "22:00-00:30" -> { start: 1320, end: 1470 }. A range that ends at or before its start runs past midnight. */
export function parseRange(range: string): Slot {
  const [a, b] = range.split('-')
  if (b === undefined) throw new Error(`Invalid range: "${range}"`)
  const start = toMin(a)
  let end = toMin(b)
  if (end <= start) end += DAY
  return { start, end }
}

/** 450 -> "07:30". Wraps past midnight. */
export function fmt(min: number): string {
  const m = ((Math.round(min) % DAY) + DAY) % DAY
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** 150 -> "2h 30m". One compact format everywhere, short enough for a figure card on a phone. */
export function duration(min: number): string {
  const t = Math.max(0, Math.round(min))
  const h = Math.floor(t / 60)
  const m = t % 60
  if (!h) return `${m}m`
  return m ? `${h}h ${m}m` : `${h}h`
}

/** Sorts slots and joins any that overlap or touch. */
export function merge(slots: Slot[]): Slot[] {
  const out: Slot[] = []
  for (const s of [...slots].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1]
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end)
    else out.push({ ...s })
  }
  return out
}

/** The spans between outages, inside [from, to). */
export function gaps(outages: Slot[], from = 0, to = DAY): Slot[] {
  const out: Slot[] = []
  let t = from
  for (const o of merge(outages)) {
    if (o.end <= from || o.start >= to) continue
    if (o.start > t) out.push({ start: t, end: o.start })
    t = Math.max(t, o.end)
  }
  if (t < to) out.push({ start: t, end: to })
  return out
}

export const total = (slots: Slot[]) => slots.reduce((s, x) => s + (x.end - x.start), 0)

/** "2026-12-29" + 1 -> "2026-12-30" */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/**
 * Applies a stage to a schedule. A slot that runs past midnight is cut at 24:00
 * and its remainder moves to the start of the next day.
 */
export function buildDays(days: AreaDay[], stage: number): Day[] {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date))
  const out: Day[] = sorted.map((d) => ({ date: d.date, outages: [] }))
  sorted.forEach((d, i) => {
    const ranges = stage > 0 ? (d.stages[stage - 1] ?? []) : []
    for (const r of ranges) {
      const s = parseRange(r)
      out[i].outages.push({ start: s.start, end: Math.min(s.end, DAY) })
      const next = out[i + 1]
      if (s.end > DAY && next && next.date === addDays(d.date, 1)) next.outages.push({ start: 0, end: s.end - DAY })
    }
  })
  return out.map((d) => ({ ...d, outages: merge(d.outages) }))
}

/** Today's date in South Africa, as YYYY-MM-DD. */
export function saToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** Minutes since midnight in South Africa. */
export function saNowMin(now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0)
  return get('hour') * 60 + get('minute')
}

export function dayLabel(date: string, today: string): string {
  if (date === today) return 'Today'
  if (date === addDays(today, 1)) return 'Tomorrow'
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat('en-ZA', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}
