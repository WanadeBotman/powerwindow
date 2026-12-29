import { describe, expect, it } from 'vitest'
import { demoSource } from './source'

describe('demo search', () => {
  it('finds suburbs ignoring case and punctuation', async () => {
    expect((await demoSource.search('allens nek')).map((a) => a.name)).toContain("Allen's Nek")
    expect((await demoSource.search('SOWETO')).length).toBeGreaterThan(20)
  })
  it('puts names that start with the query first', async () => {
    const [first] = await demoSource.search('orlando')
    expect(first.name.startsWith('Orlando')).toBe(true)
  })
  it('offers any typed place that is not in the list', async () => {
    const r = await demoSource.search('Zandspruit')
    expect(r.at(-1)?.id).toBe('demo-custom-zandspruit')
  })
  it('does not offer a duplicate for an exact match', async () => {
    const r = await demoSource.search('Melville')
    expect(r.filter((a) => a.name === 'Melville')).toHaveLength(1)
  })
  it('loads a week for listed and typed-in areas', async () => {
    const [custom] = (await demoSource.search('Zandspruit')).slice(-1)
    const week = await demoSource.week(custom)
    expect(week.days).toHaveLength(7)
    expect((await demoSource.week({ id: 'demo-diepsloot', name: 'x', region: 'y' })).area.name).toBe('Diepsloot')
  })
})
