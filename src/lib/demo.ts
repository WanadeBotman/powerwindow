import { addDays, fmt } from './time'
import { JOBURG } from './joburg'
import type { Area, AreaDay } from './types'

/** "Allen's Nek" -> "allens-nek" */
export const slug = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** A stable block number from 1 to 16 for any area id. */
export function blockFor(id: string): number {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h >>> 0) % 16) + 1
}

/**
 * Areas for demo mode: every suburb and township in the Joburg list.
 * The names are real, but each block number, and so each schedule, is generated.
 * They are not official City Power or Eskom block allocations.
 */
export const DEMO_AREAS: (Area & { block: number })[] = Object.entries(JOBURG).flatMap(([part, names]) =>
  names.map((name) => {
    const id = `demo-${slug(name)}`
    return { id, name, region: `${part}, Johannesburg`, block: blockFor(id) }
  }),
)

/** A demo area for a place that isn't in the list, so any Joburg area can be used. */
export function customArea(name: string): Area {
  const clean = name.trim().replace(/\s+/g, ' ').slice(0, 60)
  return { id: `demo-custom-${slug(clean)}`, name: clean, region: 'Johannesburg' }
}

// Each extra stage adds a block group offset, spreading outages across the 16 blocks.
const OFFSETS = [0, 8, 4, 12, 2, 10, 6, 14]
const SLOT = 120
const LENGTH = 150
const DAY_SLOTS = 12

const dayNumber = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

/** One day of the sample schedule for a block, with ranges for stages 1 to 8. */
export function demoDay(block: number, date: string): AreaDay {
  const n = dayNumber(date)
  const stages: string[][] = []
  for (let stage = 1; stage <= 8; stage++) {
    const ranges: string[] = []
    for (let i = 0; i < DAY_SLOTS; i++) {
      const hit = OFFSETS.slice(0, stage).some((k) => ((i + n * 5 + k) % 16) + 1 === block)
      if (hit) ranges.push(`${fmt(i * SLOT)}-${fmt(i * SLOT + LENGTH)}`)
    }
    stages.push(ranges)
  }
  return { date, stages }
}
export function demoWeek(block: number, from: string): AreaDay[] {
  return Array.from({ length: 7 }, (_, i) => demoDay(block, addDays(from, i)))
}
