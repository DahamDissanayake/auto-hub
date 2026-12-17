import { ConflictException } from '@nestjs/common';
import { ProjectsService } from './projects.service';

function repo(rows: any[] = []) {
  return {
    rows,
    find: jest.fn(async (o?: any) => {
      const w = o?.where ?? {};
      return rows.filter((r) => Object.keys(w).every((k) => w[k] === undefined || r[k] === w[k]));
    }),
    findOne: jest.fn(async (o: any) => rows.find((r) => Object.keys(o.where).every((k) => r[k] === o.where[k])) ?? null),
    create: jest.fn((x: any) => ({ ...x })),
    save: jest.fn(async (x: any) => { if (!x.id) x.id = 'id' + Math.random(); return x; }),
    delete: jest.fn(async () => undefined),
    count: jest.fn(async () => 0),
  };
}

function build(over: Partial<Record<string, any>> = {}) {
  const r = {
    project: repo(), phase: repo(), task: repo(), gate: repo(), decision: repo(),
    suite: repo(), entry: repo(), resource: repo(), domain: repo(), ...over,
  };
  const images = { removeEntryFiles: jest.fn(async () => undefined) };
  const svc = new ProjectsService(r.project as any, r.phase as any, r.task as any, r.gate as any,
    r.decision as any, r.suite as any, r.entry as any, r.resource as any, r.domain as any, images as any);
  return { svc, r, images };
}

describe('ProjectsService', () => {
  it('create generates a unique slug from name', async () => {
    const { svc, r } = build({ project: repo([{ id: 'x', slug: 'my-study' }]) });
    const p: any = await svc.create({ name: 'My Study' } as any);
    expect(p.slug).toBe('my-study-2');
    expect(r.project.save).toHaveBeenCalled();
  });

  it('addDomain normalizes before saving', async () => {
    const { svc, r } = build({ project: repo([{ id: 'p1' }]) });
    await svc.addDomain('p1', 'Foo.Example.com:443.');
    expect(r.domain.save).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'p1', hostname: 'foo.example.com' }));
  });

  it('addDomain rejects a hostname already paired to another project', async () => {
    const { svc } = build({
      project: repo([{ id: 'p1' }]),
      domain: repo([{ id: 'd', projectId: 'p2', hostname: 'foo.example.com' }]),
    });
    await expect(svc.addDomain('p1', 'FOO.example.com')).rejects.toBeInstanceOf(ConflictException);
  });

  it('remove deletes image files before the project row', async () => {
    const order: string[] = [];
    const { svc, r, images } = build({
      project: repo([{ id: 'p1' }]),
      entry: repo([{ id: 'e1', projectId: 'p1' }, { id: 'e2', projectId: 'p1' }]),
    });
    images.removeEntryFiles.mockImplementation(async () => { order.push('files'); });
    r.project.delete.mockImplementation(async () => { order.push('row'); });
    await svc.remove('p1');
    expect(images.removeEntryFiles).toHaveBeenCalledWith(['e1', 'e2']);
    expect(order).toEqual(['files', 'row']);
  });

  it('get returns stats from projectStats', async () => {
    const { svc } = build({
      project: repo([{ id: 'p1', name: 'N', slug: 'n', summary: '', visibility: 'hidden', repoUrl: null, startDate: '2026-01-01', endDate: null, deadlineDate: null }]),
      task: repo([
        { id: 't1', projectId: 'p1', code: 'A', done: true, dependsOn: [], critical: false, weekStart: 1, weekEnd: 2, effortDays: 1, gateCode: 'G1' },
        { id: 't2', projectId: 'p1', code: 'B', done: false, dependsOn: ['A'], critical: false, weekStart: 3, weekEnd: 4, effortDays: 2, gateCode: 'G1' },
      ]),
      gate: repo([{ id: 'g', projectId: 'p1', code: 'G1', date: '2026-02-01' }]),
    });
    const d: any = await svc.get('p1');
    expect(d.stats).toMatchObject({ done: 1, total: 2, totalWeeks: 4, nextGate: 'G1' });
    expect(d.tasks).toHaveLength(2);
  });

  it('addDomain maps a unique violation to Conflict', async () => {
    const { svc, r } = build({ project: repo([{ id: 'p1' }]) });
    r.domain.save.mockRejectedValue({ code: '23505' });
    await expect(svc.addDomain('p1', 'a.com')).rejects.toBeInstanceOf(ConflictException);
  });

  it('create retries once on slug unique violation', async () => {
    const { svc, r } = build();
    r.project.save.mockRejectedValueOnce({ code: '23505' });
    const p: any = await svc.create({ name: 'X' } as any);
    expect(r.project.save).toHaveBeenCalledTimes(2);
    expect(p.slug).toBe('x');
    r.project.save.mockRejectedValue({ code: '23505' });
    await expect(svc.create({ name: 'X' } as any)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('ProjectsService gate ordering', () => {
  it('sorts undated gates last and picks the dated gate as next', async () => {
    const mk = (rows: any[]) => ({ find: jest.fn(async () => rows), findOne: jest.fn(async () => rows[0] ?? null) });
    const svc = new (ProjectsService as any)(
      mk([{ id: 'p1', name: 'N', slug: 'n', summary: '', visibility: 'hidden', repoUrl: null, startDate: '2026-01-01', endDate: null, deadlineDate: null }]),
      mk([]), mk([]),
      mk([
        { id: 'g0', projectId: 'p1', code: 'A', date: null },
        { id: 'g1', projectId: 'p1', code: 'Z', date: '2026-02-01' },
      ]),
      mk([]), mk([]), mk([]), mk([]), mk([]), {},
    );
    const d: any = await svc.get('p1');
    expect(d.gates.map((g: any) => g.code)).toEqual(['Z', 'A']);
    expect(d.stats.nextGate).toBe('Z');
  });
});
