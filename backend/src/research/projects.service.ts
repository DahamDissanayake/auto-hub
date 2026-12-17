import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ResearchProject } from './entities/project.entity';
import { ResearchPhase } from './entities/phase.entity';
import { ResearchTask } from './entities/task.entity';
import { ResearchGate } from './entities/gate.entity';
import { ResearchDecision } from './entities/decision.entity';
import { ResearchSuite } from './entities/suite.entity';
import { ThreadEntry } from './entities/thread-entry.entity';
import { ResearchResource } from './entities/resource.entity';
import { ResearchDomain } from './entities/domain.entity';
import { ImageStorageService } from './image-storage.service';
import { normalizeHostname } from './hostname';
import { projectStats, TaskLite } from './research-stats';

export type ProjectSummary = {
  id: string; name: string; slug: string; summary: string;
  visibility: 'public' | 'hidden'; repoUrl: string | null;
  stats: ReturnType<typeof projectStats>;
};
export type ProjectDetail = ProjectSummary & {
  startDate: string | null; endDate: string | null;
  deadlineLabel: string | null; deadlineDate: string | null;
  phases: ResearchPhase[]; tasks: ResearchTask[]; gates: ResearchGate[];
  decisions: ResearchDecision[]; suites: ResearchSuite[];
  resources: ResearchResource[]; domains: ResearchDomain[];
};

const isUnique = (e: any) => (e?.code ?? e?.driverError?.code) === '23505';
const cmp = (a: string | null, b: string | null) => (a ?? '').localeCompare(b ?? '');
/** Dates ascending, undated last (matches the UI). */
const cmpNullLast = (a: string | null, b: string | null) => (a === b ? 0 : a == null ? 1 : b == null ? -1 : a.localeCompare(b));

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(ResearchProject) private projects: Repository<ResearchProject>,
    @InjectRepository(ResearchPhase) private phases: Repository<ResearchPhase>,
    @InjectRepository(ResearchTask) private tasks: Repository<ResearchTask>,
    @InjectRepository(ResearchGate) private gates: Repository<ResearchGate>,
    @InjectRepository(ResearchDecision) private decisions: Repository<ResearchDecision>,
    @InjectRepository(ResearchSuite) private suites: Repository<ResearchSuite>,
    @InjectRepository(ThreadEntry) private entries: Repository<ThreadEntry>,
    @InjectRepository(ResearchResource) private resources: Repository<ResearchResource>,
    @InjectRepository(ResearchDomain) private domains: Repository<ResearchDomain>,
    private images: ImageStorageService,
  ) {}

  private stats(p: ResearchProject, tasks: ResearchTask[], gates: ResearchGate[]) {
    const lite: TaskLite[] = tasks.map((t) => ({
      code: t.code, done: t.done, dependsOn: t.dependsOn ?? [], critical: t.critical,
      weekStart: t.weekStart ?? 0, weekEnd: t.weekEnd ?? 0, effortDays: t.effortDays,
      gate: t.gateCode,
    }));
    const start = p.startDate ?? new Date().toISOString().slice(0, 10);
    return projectStats(
      { startDate: start, endDate: p.endDate, deadlineDate: p.deadlineDate },
      lite, this.sortGates(gates), new Date(),
    );
  }

  private sortGates(gates: ResearchGate[]) {
    return [...gates].sort((a, b) => cmpNullLast(a.date, b.date) || cmp(a.code, b.code));
  }

  private summary(p: ResearchProject, tasks: ResearchTask[], gates: ResearchGate[]): ProjectSummary {
    return {
      id: p.id, name: p.name, slug: p.slug, summary: p.summary,
      visibility: p.visibility, repoUrl: p.repoUrl, stats: this.stats(p, tasks, gates),
    };
  }

  async list(): Promise<ProjectSummary[]> {
    const ps = await this.projects.find();
    ps.sort((a, b) => cmp(a.name, b.name));
    const out: ProjectSummary[] = [];
    for (const p of ps) {
      const [t, g] = await Promise.all([
        this.tasks.find({ where: { projectId: p.id } }),
        this.gates.find({ where: { projectId: p.id } }),
      ]);
      out.push(this.summary(p, t, g));
    }
    return out;
  }

  private async slugFor(name: string): Promise<string> {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
    let slug = base;
    for (let n = 2; await this.projects.findOne({ where: { slug } }); n++) slug = `${base}-${n}`;
    return slug;
  }

  async create(dto: Partial<ResearchProject>): Promise<ResearchProject> {
    const data = { ...dto, repoUrl: dto.repoUrl || null };
    for (let attempt = 0; ; attempt++) {
      const slug = await this.slugFor(dto.name as string);
      try {
        return await this.projects.save(this.projects.create({ ...data, slug }));
      } catch (e) {
        if (!isUnique(e)) throw e;
        if (attempt >= 1) throw new ConflictException('Project slug already taken');
      }
    }
  }

  private async mustFind(id: string): Promise<ResearchProject> {
    const p = await this.projects.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Project not found');
    return p;
  }

  async get(id: string): Promise<ProjectDetail> {
    const p = await this.mustFind(id);
    const where = { projectId: id };
    const [phases, tasks, gates, decisions, suites, resources, domains] = await Promise.all([
      this.phases.find({ where }), this.tasks.find({ where }), this.gates.find({ where }),
      this.decisions.find({ where }), this.suites.find({ where }),
      this.resources.find({ where }), this.domains.find({ where }),
    ]);
    phases.sort((a, b) => a.position - b.position);
    const pos = new Map(phases.map((ph) => [ph.id, ph.position]));
    // Tasks: by phase position (unphased last), then code.
    tasks.sort((a, b) =>
      (pos.get(a.phaseId as string) ?? 1e9) - (pos.get(b.phaseId as string) ?? 1e9) ||
      cmp(a.code, b.code));
    resources.sort((a, b) => a.position - b.position);
    return {
      ...this.summary(p, tasks, gates),
      startDate: p.startDate, endDate: p.endDate,
      deadlineLabel: p.deadlineLabel, deadlineDate: p.deadlineDate,
      phases, tasks, gates: this.sortGates(gates), decisions, suites, resources, domains,
    };
  }

  async update(id: string, dto: Partial<ResearchProject>): Promise<ResearchProject> {
    const p = await this.mustFind(id);
    Object.assign(p, dto);
    if ('repoUrl' in dto) p.repoUrl = dto.repoUrl || null;
    return this.projects.save(p);
  }

  async remove(id: string): Promise<void> {
    await this.mustFind(id);
    const entries = await this.entries.find({ where: { projectId: id } });
    await this.images.removeEntryFiles(entries.map((e) => e.id));
    await this.projects.delete(id);
  }

  async addResource(id: string, dto: { label: string; url: string }) {
    await this.mustFind(id);
    const existing = await this.resources.find({ where: { projectId: id } });
    const position = existing.reduce((m, r) => Math.max(m, r.position + 1), 0);
    return this.resources.save(this.resources.create({ projectId: id, label: dto.label, url: dto.url, position }));
  }

  async removeResource(id: string, resourceId: string): Promise<void> {
    const r = await this.resources.findOne({ where: { id: resourceId, projectId: id } });
    if (!r) throw new NotFoundException('Resource not found');
    await this.resources.delete(resourceId);
  }

  async addDomain(id: string, hostname: string) {
    await this.mustFind(id);
    const host = normalizeHostname(hostname);
    if (await this.domains.findOne({ where: { hostname: host } })) {
      throw new ConflictException('Hostname already paired to a project');
    }
    try {
      return await this.domains.save(this.domains.create({ projectId: id, hostname: host }));
    } catch (e) {
      if (isUnique(e)) throw new ConflictException('Hostname already paired to a project');
      throw e;
    }
  }

  async removeDomain(id: string, domainId: string): Promise<void> {
    const d = await this.domains.findOne({ where: { id: domainId, projectId: id } });
    if (!d) throw new NotFoundException('Domain not found');
    await this.domains.delete(domainId);
  }
}
