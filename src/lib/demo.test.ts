import { describe, expect, it } from 'vitest'
import { DEMO_AREAS, blockFor, customArea, demoDay } from './demo'
import { parseRange, total } from './time'

describe('demo schedule', () => {
  it('is the same every time for a block and date', () => {
    expect(demoDay(3, '2026-12-29')).toEqual(demoDay(3, '2026-12-29'))
  })
  it('never has fewer outages at a higher stage', () => {
    for (const a of DEMO_AREAS) {
      const d = demoDay(a.block, '2026-12-29')
      const hours = d.stages.map((r) => total(r.map(parseRange)))
      hours.slice(1).forEach((h, i) => expect(h).toBeGreaterThanOrEqual(hours[i]))
    }
  })
  it('gives every block several outages a day at stage 8', () => {
    for (let block = 1; block <= 16; block++) expect(demoDay(block, '2026-12-29').stages[7].length).toBeGreaterThanOrEqual(5)
  })
})

describe('Joburg areas', () => {
  it('has a unique id for every area', () => {
    const ids = DEMO_AREAS.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
  it('keeps the id used by saved profiles', () => {
    expect(DEMO_AREAS.some((a) => a.id === 'demo-braamfontein')).toBe(true)
  })
  it('gives a typed-in place a stable block', () => {
    const a = customArea('  Zandspruit  ')
    expect(a).toEqual({ id: 'demo-custom-zandspruit', name: 'Zandspruit', region: 'Johannesburg' })
    expect(blockFor(a.id)).toBe(blockFor('demo-custom-zandspruit'))
    expect(blockFor(a.id)).toBeGreaterThanOrEqual(1)
    expect(blockFor(a.id)).toBeLessThanOrEqual(16)
  })
})
