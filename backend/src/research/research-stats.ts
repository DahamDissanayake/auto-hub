export type TaskLite = {
  code: string;
  done: boolean;
  dependsOn: string[];
  critical: boolean;
  weekStart: number;
  weekEnd: number;
  effortDays: number | null;
  gate: string | null;
};

const DAY = 86400000;
const WEEK = 7 * DAY;

function utcDay(s: string): number {
  return Date.parse(s.length === 10 ? s + 'T00:00:00Z' : s);
}
function todayUtc(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Not done, and every dependency exists and is done. Unknown codes and cycles mean not ready. */
export function isReady(task: TaskLite, all: TaskLite[]): boolean {
  if (task.done) return false;
  const byCode = new Map(all.map((x) => [x.code, x]));
  return (
    task.dependsOn.every((c) => byCode.get(c)?.done === true) &&
    !hasCycle(task, byCode)
  );
}

function hasCycle(task: TaskLite, byCode: Map<string, TaskLite>): boolean {
  const seen = new Set<string>();
  const stack = [...task.dependsOn];
  while (stack.length) {
    const c = stack.pop() as string;
    if (c === task.code) return true;
    if (seen.has(c)) continue;
    seen.add(c);
    const n = byCode.get(c);
    if (n) stack.push(...n.dependsOn);
  }
  return false;
}

/** Gates in the given order: first non-passed is 'next', later non-passed are 'waiting'. */
export function gateStatuses(
  gates: { code: string }[],
  tasks: TaskLite[],
): Record<string, 'passed' | 'next' | 'waiting'> {
  const out: Record<string, 'passed' | 'next' | 'waiting'> = {};
  let nextTaken = false;
  for (const g of gates) {
    const mine = tasks.filter((x) => x.gate === g.code);
    if (mine.length > 0 && mine.every((x) => x.done)) out[g.code] = 'passed';
    else if (!nextTaken) {
      out[g.code] = 'next';
      nextTaken = true;
    } else out[g.code] = 'waiting';
  }
  return out;
}

export function projectStats(
  project: {
    startDate: string;
    endDate: string | null;
    deadlineDate: string | null;
  },
  tasks: TaskLite[],
  gates: { code: string }[],
  today: Date,
) {
  const start = utcDay(project.startDate);
  const t0 = todayUtc(today);
  const maxEnd = tasks.reduce((m, x) => Math.max(m, x.weekEnd || 0), 0);
  const totalWeeks = project.endDate
    ? Math.max(1, Math.ceil((utcDay(project.endDate) - start) / WEEK))
    : Math.max(1, maxEnd);
  const raw = Math.floor((t0 - start) / WEEK) + 1;
  const currentWeek = Math.min(totalWeeks, Math.max(1, raw));
  const statuses = gateStatuses(gates, tasks);
  const nextGate = gates.find((g) => statuses[g.code] === 'next')?.code ?? null;
  return {
    done: tasks.filter((x) => x.done).length,
    total: tasks.length,
    currentWeek,
    totalWeeks,
    nextGate,
    daysToDeadline: project.deadlineDate
      ? Math.ceil((utcDay(project.deadlineDate) - t0) / DAY)
      : null,
    effortDone: tasks.reduce((s, x) => s + (x.done ? x.effortDays ?? 0 : 0), 0),
    effortTotal: tasks.reduce((s, x) => s + (x.effortDays ?? 0), 0),
  };
}
