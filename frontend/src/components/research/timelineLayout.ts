import type { ResearchTask } from '@/lib/research/types'

export type BarState = 'todo' | 'critical' | 'done' | 'milestone'
export interface Bar { code: string; leftPct: number; widthPct: number; state: BarState }
type T = Pick<ResearchTask, 'code' | 'weekStart' | 'weekEnd' | 'effortDays' | 'critical' | 'done'>

export function isMilestone(t: Pick<ResearchTask, 'weekStart' | 'weekEnd' | 'effortDays'>): boolean {
  return !t.effortDays && t.weekStart != null && t.weekStart === t.weekEnd
}

export function layoutBars(tasks: T[], totalWeeks: number): Bar[] {
  if (!(totalWeeks > 0)) return []
  const out: Bar[] = []
  for (const t of tasks) {
    if (t.weekStart == null || t.weekEnd == null) continue
    const s = Math.min(Math.max(t.weekStart, 1), totalWeeks)
    const e = Math.min(Math.max(t.weekEnd, s), totalWeeks)
    const state: BarState = t.done ? 'done' : isMilestone(t) ? 'milestone' : t.critical ? 'critical' : 'todo'
    out.push({ code: t.code, leftPct: ((s - 1) / totalWeeks) * 100, widthPct: ((e - s + 1) / totalWeeks) * 100, state })
  }
  return out
}

const DAY = 864e5
/** Parse YYYY-MM-DD to a UTC day number; null if absent/invalid. */
export function dayNum(s: string | null | undefined): number | null {
  if (!s) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (!m) return null
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY
}
export function todayNum(now = new Date()): number {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY
}
