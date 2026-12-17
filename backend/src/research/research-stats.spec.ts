import { gateStatuses, isReady, projectStats, TaskLite } from './research-stats';

const t = (code: string, o: Partial<TaskLite> = {}): TaskLite => ({
  code, done: false, dependsOn: [], critical: false,
  weekStart: 1, weekEnd: 1, effortDays: null, gate: null, ...o,
});
const d = (s: string) => new Date(s + 'T00:00:00Z');

describe('research-stats', () => {
  it('zero tasks gives done 0 total 0 and effort 0 of 0', () => {
    const s = projectStats({ startDate: '2026-01-01', endDate: null, deadlineDate: null }, [], [], d('2026-01-02'));
    expect(s.done).toBe(0);
    expect(s.total).toBe(0);
    expect(s.effortDone).toBe(0);
    expect(s.effortTotal).toBe(0);
    expect(Number.isNaN(s.currentWeek)).toBe(false);
    expect(s.totalWeeks).toBeGreaterThanOrEqual(1);
  });
  it('isReady false when dependency code unknown', () => {
    const a = t('A', { dependsOn: ['X'] });
    expect(isReady(a, [a])).toBe(false);
  });
  it('isReady false for a dependency cycle', () => {
    const a = t('A', { dependsOn: ['B'] });
    const b = t('B', { dependsOn: ['A'] });
    expect(isReady(a, [a, b])).toBe(false);
  });
  it('isReady true when all deps done and task not done', () => {
    const a = t('A', { done: true });
    const b = t('B', { dependsOn: ['A'] });
    expect(isReady(b, [a, b])).toBe(true);
    expect(isReady(a, [a, b])).toBe(false);
  });
  it('gate with no tasks is not passed', () => {
    expect(gateStatuses([{ code: 'G1' }], [])).toEqual({ G1: 'next' });
  });
  it('first non-passed gate is next, later ones waiting', () => {
    const tasks = [t('A', { done: true, gate: 'G1' }), t('B', { gate: 'G2' }), t('C', { gate: 'G3' })];
    expect(gateStatuses([{ code: 'G1' }, { code: 'G2' }, { code: 'G3' }], tasks)).toEqual({
      G1: 'passed', G2: 'next', G3: 'waiting',
    });
  });
  it('currentWeek clamps to 1..totalWeeks', () => {
    const p = { startDate: '2026-01-01', endDate: '2026-01-29', deadlineDate: '2026-01-29' };
    expect(projectStats(p, [], [], d('2025-12-01')).currentWeek).toBe(1);
    const s = projectStats(p, [], [], d('2026-06-01'));
    expect(s.totalWeeks).toBe(4);
    expect(s.currentWeek).toBe(4);
    expect(projectStats(p, [], [], d('2026-01-09')).currentWeek).toBe(2);
  });
  it('totalWeeks is 13 for 2026-12-14..2027-03-14 even when the deadline is 2027-03-01', () => {
    const s = projectStats({ startDate: '2026-12-14', endDate: '2027-03-14', deadlineDate: '2027-03-01' }, [], [], d('2026-12-15'));
    expect(s.totalWeeks).toBe(13);
  });
  it('daysToDeadline is null without a deadline', () => {
    expect(projectStats({ startDate: '2026-01-01', endDate: null, deadlineDate: null }, [], [], d('2026-01-02')).daysToDeadline).toBeNull();
    expect(projectStats({ startDate: '2026-01-01', endDate: null, deadlineDate: '2026-01-11' }, [], [], d('2026-01-02')).daysToDeadline).toBe(9);
  });
  it('effortDone sums effortDays of done tasks, null counts 0', () => {
    const tasks = [t('A', { done: true, effortDays: 3 }), t('B', { done: true }), t('C', { effortDays: 2 })];
    const s = projectStats({ startDate: '2026-01-01', endDate: null, deadlineDate: null }, tasks, [], d('2026-01-02'));
    expect(s.effortDone).toBe(3);
    expect(s.effortTotal).toBe(5);
  });
});
