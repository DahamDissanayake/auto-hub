import { describe, it, expect } from 'vitest'
import { deriveReady, gateState, projectProgress } from './derive'
import type { ResearchTask } from './types'

const t = (code: string, o: Partial<ResearchTask> = {}): ResearchTask => ({
  id: code, projectId: 'p', phaseId: null, code, title: code, workstream: null, dependsOn: [],
  weekStart: 1, weekEnd: 1, effortDays: null, critical: false, twoPerson: false, steps: [], tests: '',
  doneWhen: '', gateCode: null, decisionCodes: [], suiteCodes: [], done: false, doneAt: null, ...o,
})

describe('deriveReady', () => {
  it('ready when deps done', () => {
    const all = [t('A', { done: true }), t('B', { dependsOn: ['A'] })]
    expect(deriveReady(all[1], all)).toBe(true)
  })
  it('done task is not ready', () => {
    const all = [t('A', { done: true })]
    expect(deriveReady(all[0], all)).toBe(false)
  })
  it('unknown dependency is not ready', () => {
    const all = [t('B', { dependsOn: ['ZZ'] })]
    expect(deriveReady(all[0], all)).toBe(false)
  })
  it('cycle is not ready', () => {
    const all = [t('A', { dependsOn: ['B'] }), t('B', { dependsOn: ['A'] })]
    expect(deriveReady(all[0], all)).toBe(false)
  })
})

describe('gateState', () => {
  it('passed / next / waiting in order', () => {
    const tasks = [t('A', { done: true, gateCode: 'G1' }), t('B', { gateCode: 'G2' }), t('C', { gateCode: 'G3' })]
    expect(gateState([{ code: 'G1' }, { code: 'G2' }, { code: 'G3' }], tasks)).toEqual({ G1: 'passed', G2: 'next', G3: 'waiting' })
  })
  it('gate with no tasks is never passed', () => {
    expect(gateState([{ code: 'G1' }], [])).toEqual({ G1: 'next' })
  })
})

describe('projectProgress', () => {
  it('zero tasks gives 0', () => {
    expect(projectProgress([])).toEqual({ done: 0, total: 0, percent: 0 })
  })
  it('counts done', () => {
    expect(projectProgress([t('A', { done: true }), t('B')])).toEqual({ done: 1, total: 2, percent: 50 })
  })
})
