import { ConflictException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { ProjectDetail, ProjectsService } from './projects.service';
import { ResearchProject } from './entities/project.entity';
import { ResearchPhase } from './entities/phase.entity';
import { ResearchTask } from './entities/task.entity';
import { ResearchGate } from './entities/gate.entity';
import { ResearchDecision } from './entities/decision.entity';
import { ResearchSuite } from './entities/suite.entity';
import seed from './seed/reflex-vla.json';

const SLUG = 'reflex-vla';
// Seed gate dates are [year, 1-based month, day].
const iso = (a: number[]) => `${a[0]}-${String(a[1]).padStart(2, '0')}-${String(a[2]).padStart(2, '0')}`;

@Injectable()
export class ImportService {
  constructor(private readonly ds: DataSource, private readonly projects: ProjectsService) {}

  async importReflexVla(): Promise<ProjectDetail> {
    const id = await this.ds.transaction(async (m) => {
      if (await m.findOne(ResearchProject, { where: { slug: SLUG } })) {
        throw new ConflictException('Project reflex-vla already exists');
      }
      const project: any = await m.save(ResearchProject, {
        name: 'Reflex-VLA', slug: SLUG, summary: '',
        startDate: '2026-12-14', endDate: '2027-03-14',
        deadlineLabel: 'IROS', deadlineDate: '2027-03-01', visibility: 'hidden',
      } as any);
      const projectId = project.id;
      const phases: any[] = await m.save(ResearchPhase, seed.PH.map((p: any, i: number) => ({
        projectId, position: i, name: p.n, week: p.w, lede: p.l, gateCode: p.g ?? null, art: seed.ART[i] ?? null,
      })) as any);
      await m.save(ResearchTask, seed.TK.map((t: any) => ({
        projectId, phaseId: phases[t.p]?.id ?? null, code: t.id, title: t.t, workstream: t.ws ?? null,
        dependsOn: t.dep ?? [], weekStart: t.a ?? null, weekEnd: t.b ?? null, effortDays: t.d ?? null,
        critical: !!t.cr, twoPerson: !!t.two, steps: t.st ?? [], tests: t.te ?? '', doneWhen: t.dw ?? '',
        gateCode: t.g ?? null, decisionCodes: t.x ?? [], suiteCodes: t.su ?? [], done: false,
      })) as any);
      await m.save(ResearchGate, seed.GT.map((g: any) => ({
        projectId, code: g.id, name: g.n, date: iso(g.dt), passCriteria: g.ok ?? '', fallback: g.fb ?? '', taskCodes: g.k ?? [],
      })) as any);
      await m.save(ResearchDecision, seed.decisions.map((d: any) => ({
        projectId, code: d.id, title: d.t, options: d.o ?? [], measure: d.h ?? '', pickRule: d.r ?? '',
        taskCodes: d.k ?? [], chosen: null, notes: '',
      })) as any);
      await m.save(ResearchSuite, seed.SU.map((s: any) => ({
        projectId, code: s.id, title: s.t, covers: s.w ?? '', measured: s.h ?? '', passLine: s.p ?? '', runs: s.n ?? '',
      })) as any);
      return projectId as string;
    });
    return this.projects.get(id);
  }
}
