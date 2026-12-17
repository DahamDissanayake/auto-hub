import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ContentService } from './content.service';

const repo = () => {
  const rows: any[] = [];
  return {
    rows,
    create: jest.fn((d) => ({ ...d })),
    save: jest.fn(async (r) => { if (!r.id) r.id = `id${rows.length + 1}`; if (!rows.includes(r)) rows.push(r); return r; }),
    findOne: jest.fn(async ({ where }) => rows.find((r) => Object.keys(where).every((k) => r[k] === where[k])) ?? null),
    find: jest.fn(async ({ where }) => rows.filter((r) => Object.keys(where).every((k) => r[k] === where[k]))),
    delete: jest.fn(async (id) => { const i = rows.findIndex((r) => r.id === id); if (i >= 0) rows.splice(i, 1); }),
  };
};

function make() {
  const r = { phase: repo(), task: repo(), gate: repo(), decision: repo(), suite: repo(), entries: repo() };
  const calls: string[] = [];
  const images: any = { removeEntryFiles: jest.fn(async () => { calls.push('files'); }) };
  r.task.delete.mockImplementation(async (id: any) => { calls.push('delete'); const i = r.task.rows.findIndex((x) => x.id === id); r.task.rows.splice(i, 1); });
  const s = new ContentService(r.phase as any, r.task as any, r.gate as any, r.decision as any, r.suite as any, r.entries as any, images);
  return { s, r, images, calls };
}

describe('ContentService', () => {
  it('create task with duplicate code in the same project throws Conflict', async () => {
    const { s } = make();
    await s.create('task', 'p1', { code: 'A1', title: 't' });
    await expect(s.create('task', 'p1', { code: 'A1', title: 'u' })).rejects.toBeInstanceOf(ConflictException);
  });
  it('same code in a different project is allowed', async () => {
    const { s } = make();
    await s.create('task', 'p1', { code: 'A1', title: 't' });
    await expect(s.create('task', 'p2', { code: 'A1', title: 't' })).resolves.toBeDefined();
  });
  it('maps 23505 on save to Conflict', async () => {
    const { s, r } = make();
    r.gate.save.mockRejectedValueOnce({ code: '23505' });
    await expect(s.create('gate', 'p1', { code: 'G', name: 'g' })).rejects.toBeInstanceOf(ConflictException);
  });
  it('update with a code taken by another row throws Conflict', async () => {
    const { s } = make();
    await s.create('suite', 'p1', { code: 'S1', title: 'a' });
    const b: any = await s.create('suite', 'p1', { code: 'S2', title: 'b' });
    await expect(s.update('suite', b.id, { code: 'S1' })).rejects.toBeInstanceOf(ConflictException);
    await expect(s.update('suite', b.id, { title: 'x' })).resolves.toMatchObject({ title: 'x' });
  });
  it('update/remove of a missing row is NotFound', async () => {
    const { s } = make();
    await expect(s.update('phase', 'nope', {})).rejects.toBeInstanceOf(NotFoundException);
    await expect(s.remove('phase', 'nope')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('setTaskDone(true) sets doneAt and false clears it', async () => {
    const { s } = make();
    const t: any = await s.create('task', 'p1', { code: 'A1', title: 't' });
    const on = await s.setTaskDone(t.id, true);
    expect(on.done).toBe(true); expect(on.doneAt).toBeInstanceOf(Date);
    const off = await s.setTaskDone(t.id, false);
    expect(off.done).toBe(false); expect(off.doneAt).toBeNull();
  });
  it('setDecisionChoice rejects a chosen value not in options', async () => {
    const { s } = make();
    const d: any = await s.create('decision', 'p1', { code: 'D1', title: 'd', options: ['a', 'b'] });
    await expect(s.setDecisionChoice(d.id, 'z', '')).rejects.toBeInstanceOf(BadRequestException);
    expect(await s.setDecisionChoice(d.id, 'a', 'why')).toMatchObject({ chosen: 'a', notes: 'why' });
    expect(await s.setDecisionChoice(d.id, null, '')).toMatchObject({ chosen: null });
  });
  it('remove task removes image files of its entries first', async () => {
    const { s, r, images, calls } = make();
    const t: any = await s.create('task', 'p1', { code: 'A1', title: 't' });
    r.entries.rows.push({ id: 'e1', taskId: t.id }, { id: 'e2', taskId: t.id });
    await s.remove('task', t.id);
    expect(images.removeEntryFiles).toHaveBeenCalledWith(['e1', 'e2']);
    expect(calls).toEqual(['files', 'delete']);
  });
});

describe('ContentService phase/week validation', () => {
  it('rejects phaseId from another project, accepts own', async () => {
    const { s, r } = make();
    r.phase.rows.push({ id: 'ph1', projectId: 'p1' });
    await expect(s.create('task', 'p2', { code: 'A', title: 't', phaseId: 'ph1' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(s.create('task', 'p1', { code: 'A', title: 't', phaseId: 'ph1' })).resolves.toBeDefined();
    const t = await s.create('task', 'p1', { code: 'B', title: 't' });
    await expect(s.update('task', (t as any).id, { phaseId: 'nope' })).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects weekEnd < weekStart', async () => {
    const { s } = make();
    await expect(s.create('task', 'p1', { code: 'A', title: 't', weekStart: 3, weekEnd: 2 })).rejects.toBeInstanceOf(BadRequestException);
    const t: any = await s.create('task', 'p1', { code: 'B', title: 't', weekStart: 3, weekEnd: 4 });
    await expect(s.update('task', t.id, { weekEnd: 1 })).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('ContentService week PATCH', () => {
  it('allows clearing weekStart with explicit null while lowering weekEnd', async () => {
    const { s } = make();
    const t: any = await s.create('task', 'p1', { code: 'W', title: 't', weekStart: 3, weekEnd: 5 });
    await expect(s.update('task', t.id, { weekStart: null, weekEnd: 2 })).resolves.toMatchObject({ weekStart: null, weekEnd: 2 });
  });
  it('still rejects weekEnd alone below the stored weekStart', async () => {
    const { s } = make();
    const t: any = await s.create('task', 'p1', { code: 'W', title: 't', weekStart: 3, weekEnd: 5 });
    await expect(s.update('task', t.id, { weekEnd: 2 })).rejects.toBeInstanceOf(BadRequestException);
  });
});
