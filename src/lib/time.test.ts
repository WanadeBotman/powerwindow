import { describe, expect, it } from 'vitest'
import { addDays, buildDays, duration, fmt, gaps, merge, parseRange, saNowMin, saToday } from './time'

describe('parseRange', () => {
  it('reads a same-day range', () => {
    expect(parseRange('16:00-18:30')).toEqual({ start: 960, end: 1110 })
  })
  it('extends a range that runs past midnight', () => {
    expect(parseRange('22:00-00:30')).toEqual({ start: 1320, end: 1470 })
  })
  it('rejects malformed input', () => {
    expect(() => parseRange('16:00')).toThrow()
    expect(() => parseRange('4pm-6pm')).toThrow()
  })
})

describe('formatting', () => {
  it('wraps minutes into a clock time', () => {
    expect(fmt(1470)).toBe('00:30')
    expect(fmt(65)).toBe('01:05')
  })
  it('never prints 60 minutes', () => {
    expect(duration(119.7)).toBe('2h')
    expect(duration(150)).toBe('2h 30m')
    expect(duration(45)).toBe('45m')
  })
})

describe('merge and gaps', () => {
  it('joins overlapping and touching slots', () => {
    expect(merge([{ start: 600, end: 750 }, { start: 0, end: 150 }, { start: 720, end: 870 }, { start: 150, end: 200 }])).toEqual([
      { start: 0, end: 200 },
      { start: 600, end: 870 },
    ])
  })
  it('finds the time with power', () => {
    expect(gaps([{ start: 120, end: 270 }, { start: 960, end: 1110 }])).toEqual([
      { start: 0, end: 120 },
      { start: 270, end: 960 },
      { start: 1110, end: 1440 },
    ])
  })
  it('respects a start time', () => {
    expect(gaps([{ start: 120, end: 270 }], 200)).toEqual([{ start: 270, end: 1440 }])
  })
})

describe('buildDays', () => {
  const days = [
    { date: '2026-12-29', stages: [['22:00-00:30'], ['06:00-08:30', '22:00-00:30']] },
    { date: '2026-12-30', stages: [[], ['10:00-12:30']] },
  ]
  it('carries the overnight part of a slot into the next day', () => {
    const [a, b] = buildDays(days, 1)
    expect(a.outages).toEqual([{ start: 1320, end: 1440 }])
    expect(b.outages).toEqual([{ start: 0, end: 30 }])
  })
  it('uses the ranges for the chosen stage', () => {
    expect(buildDays(days, 2)[1].outages).toEqual([{ start: 0, end: 30 }, { start: 600, end: 750 }])
  })
  it('has no outages at stage 0', () => {
    expect(buildDays(days, 0).every((d) => d.outages.length === 0)).toBe(true)
  })
})

describe('South African dates', () => {
  it('rolls over at midnight SAST, not UTC', () => {
    const at = new Date('2026-12-29T22:30:00Z') // 00:30 on the 30th in Johannesburg
    expect(saToday(at)).toBe('2026-12-30')
    expect(saNowMin(at)).toBe(30)
  })
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
})
