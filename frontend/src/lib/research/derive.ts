import type { GateState, ResearchTask } from './types'

type TaskLike = Pick<ResearchTask, 'code' | 'done' | 'dependsOn'>

function hasCycle(task: TaskLike, byCode: Map<string, TaskLike>): boolean {
  const seen = new Set<string>()
  const stack = [...task.dependsOn]
  while (stack.length) {
    const c = stack.pop() as string
    if (c === task.code) return true
    if (seen.has(c)) continue
    seen.add(c)
    const n = byCode.get(c)
    if (n) stack.push(...n.dependsOn)
  }
  return false
}

/** Mirrors backend isReady: not done, all deps exist and are done, no cycle. */
export function deriveReady(task: TaskLike, all: TaskLike[]): boolean {
  if (task.done) return false
  const byCode = new Map(all.map((x) => [x.code, x]))
  return task.dependsOn.every((c) => byCode.get(c)?.done === true) && !hasCycle(task, byCode)
}

/** Mirrors backend gateStatuses. Gates must be ordered (date asc, then code). */
export function gateState(
  gates: { code: string }[],
  tasks: Pick<ResearchTask, 'gateCode' | 'done'>[],
): Record<string, GateState> {
  const out: Record<string, GateState> = {}
  let nextTaken = false
  for (const g of gates) {
    const mine = tasks.filter((x) => x.gateCode === g.code)
    if (mine.length > 0 && mine.every((x) => x.done)) out[g.code] = 'passed'
    else if (!nextTaken) { out[g.code] = 'next'; nextTaken = true }
    else out[g.code] = 'waiting'
  }
  return out
}

export function projectProgress(tasks: { done: boolean }[]) {
  const done = tasks.filter((t) => t.done).length
  const total = tasks.length
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 }
}
