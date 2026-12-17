import { describe, it, expect } from 'vitest'
import { layoutBars } from './timelineLayout'

const t = (o: any) => ({ code: 'T1', weekStart: 2, weekEnd: 4, effortDays: 3, critical: false, done: false, ...o })

describe('layoutBars', () => {
  it('computes left and width for W2 to W4 of 13', () => {
    const [b] = layoutBars([t({})], 13)
    expect(b.leftPct).toBeCloseTo(100 / 13)
    expect(b.widthPct).toBeCloseTo(300 / 13)
    expect(b.state).toBe('todo')
  })
  it('done wins over critical for state', () => {
    expect(layoutBars([t({ critical: true })], 13)[0].state).toBe('critical')
    expect(layoutBars([t({ critical: true, done: true })], 13)[0].state).toBe('done')
  })
  it('week range beyond totalWeeks is clamped', () => {
    const [b] = layoutBars([t({ weekStart: 12, weekEnd: 20 })], 13)
    expect(b.leftPct + b.widthPct).toBeCloseTo(100)
    const [c] = layoutBars([t({ weekStart: 30, weekEnd: 40 })], 13)
    expect(c.leftPct + c.widthPct).toBeLessThanOrEqual(100.0001)
    expect(c.widthPct).toBeGreaterThan(0)
  })
  it('milestone when effort 0/null and start equals end; null weeks skipped', () => {
    expect(layoutBars([t({ weekStart: 3, weekEnd: 3, effortDays: 0 })], 13)[0].state).toBe('milestone')
    expect(layoutBars([t({ weekStart: 3, weekEnd: 3, effortDays: null })], 13)[0].state).toBe('milestone')
    expect(layoutBars([t({ weekStart: null, weekEnd: null })], 13)).toEqual([])
    expect(layoutBars([t({})], 0)).toEqual([])
  })
})
