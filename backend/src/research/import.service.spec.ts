import { ConflictException } from '@nestjs/common';
import { ImportService } from './import.service';
import { ResearchProject } from './entities/project.entity';
import { ResearchPhase } from './entities/phase.entity';
import { ResearchTask } from './entities/task.entity';
import { ResearchGate } from './entities/gate.entity';
import { ResearchDecision } from './entities/decision.entity';
import { ResearchSuite } from './entities/suite.entity';
import seed from './seed/reflex-vla.json';

function build(existing = false) {
  const saved = new Map<any, any[]>();
  let n = 0;
  const manager: any = {
    findOne: jest.fn(async () => (existing ? { id: 'old' } : null)),
    save: jest.fn(async (E: any, x: any) => {
      const list = Array.isArray(x) ? x : [x];
      list.forEach((o) => { o.id = 'id' + ++n; });
      saved.set(E, [...(saved.get(E) ?? []), ...list]);
      return x;
    }),
  };
  const ds: any = { transaction: jest.fn(async (cb: any) => cb(manager)) };
  const projects: any = { get: jest.fn(async (id: string) => ({ id })) };
  return { svc: new ImportService(ds, projects), saved, ds, projects };
}

describe('ImportService', () => {
  it('importReflexVla creates 53 tasks with codes from the seed', async () => {
    const { svc, saved, ds, projects } = build();
    const res = await svc.importReflexVla();
    expect(ds.transaction).toHaveBeenCalledTimes(1);
    const p = saved.get(ResearchProject)![0];
    expect(p).toMatchObject({
      name: 'Reflex-VLA', slug: 'reflex-vla', startDate: '2026-12-14', endDate: '2027-03-14',
      deadlineLabel: 'IROS', deadlineDate: '2027-03-01', visibility: 'hidden',
    });
    const tasks = saved.get(ResearchTask)!;
    expect(tasks).toHaveLength(53);
    expect(tasks.map((t) => t.code)).toEqual(seed.TK.map((t: any) => t.id));
    expect(saved.get(ResearchPhase)).toHaveLength(6);
    expect(saved.get(ResearchGate)).toHaveLength(seed.GT.length);
    expect(saved.get(ResearchDecision)).toHaveLength(seed.decisions.length);
    expect(saved.get(ResearchSuite)).toHaveLength(seed.SU.length);
    expect(projects.get).toHaveBeenCalledWith(p.id);
    expect(res).toEqual({ id: p.id });
  });

  it('maps depends_on codes, phase, gate codes and dates', async () => {
    const { svc, saved } = build();
    await svc.importReflexVla();
    const tasks = saved.get(ResearchTask)!;
    const t2 = tasks.find((t) => t.code === 'T0.2')!;
    expect(t2.dependsOn).toEqual(['T0.1']);
    expect(t2).toMatchObject({ weekStart: 1, weekEnd: 2, effortDays: 1.5, critical: false, workstream: 'sim' });
    const phases = saved.get(ResearchPhase)!;
    expect(t2.phaseId).toBe(phases[0].id);
    expect(phases[0]).toMatchObject({ name: 'Setup', gateCode: 'G0', position: 0 });
    expect(phases[0].art).toContain('<svg');
    const gates = saved.get(ResearchGate)!;
    expect(gates.find((g) => g.code === 'G0')!.date).toBe('2026-12-20');
    expect(gates.find((g) => g.code === 'IROS')!.date).toBe('2027-03-01');
    expect(gates.find((g) => g.code === 'G0')!.taskCodes).toEqual(['T0.5', 'T0.6']);
    const x1 = saved.get(ResearchDecision)!.find((d) => d.code === 'X1')!;
    expect(x1).toMatchObject({ title: 'Base VLM', taskCodes: ['T0.5'] });
    expect(x1.options).toHaveLength(3);
  });

  it('second import throws Conflict', async () => {
    const { svc, ds } = build(true);
    await expect(svc.importReflexVla()).rejects.toBeInstanceOf(ConflictException);
    expect(ds.transaction).toHaveBeenCalled();
  });

  it('every dependsOn code in the seed exists', () => {
    const codes = new Set(seed.TK.map((t: any) => t.id));
    for (const t of seed.TK as any[]) for (const d of t.dep) expect(codes.has(d)).toBe(true);
    for (const t of seed.TK as any[]) {
      for (const g of [t.g].filter(Boolean)) expect(seed.GT.some((x: any) => x.id === g)).toBe(true);
      for (const x of t.x ?? []) expect(seed.decisions.some((d: any) => d.id === x)).toBe(true);
      for (const s of t.su ?? []) expect(seed.SU.some((d: any) => d.id === s)).toBe(true);
    }
  });
});
