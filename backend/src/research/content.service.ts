import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResearchPhase } from './entities/phase.entity';
import { ResearchTask } from './entities/task.entity';
import { ResearchGate } from './entities/gate.entity';
import { ResearchDecision } from './entities/decision.entity';
import { ResearchSuite } from './entities/suite.entity';
import { ThreadEntry } from './entities/thread-entry.entity';
import { ImageStorageService } from './image-storage.service';

export type ContentKind = 'phase' | 'task' | 'gate' | 'decision' | 'suite';
const CODED: ContentKind[] = ['task', 'gate', 'decision', 'suite'];
const isUnique = (e: any) => (e?.code ?? e?.driverError?.code) === '23505';

@Injectable()
export class ContentService {
  private repos: Record<ContentKind, Repository<any>>;

  constructor(
    @InjectRepository(ResearchPhase) phases: Repository<ResearchPhase>,
    @InjectRepository(ResearchTask) private tasks: Repository<ResearchTask>,
    @InjectRepository(ResearchGate) gates: Repository<ResearchGate>,
    @InjectRepository(ResearchDecision) private decisions: Repository<ResearchDecision>,
    @InjectRepository(ResearchSuite) suites: Repository<ResearchSuite>,
    @InjectRepository(ThreadEntry) private entries: Repository<ThreadEntry>,
    private images: ImageStorageService,
  ) {
    this.repos = { phase: phases, task: tasks, gate: gates, decision: decisions, suite: suites };
  }

  private async save(kind: ContentKind, row: any) {
    try {
      return await this.repos[kind].save(row);
    } catch (e) {
      if (isUnique(e)) throw new ConflictException(`Duplicate ${kind} code in this project`);
      throw e;
    }
  }

  private async mustFind(kind: ContentKind, id: string) {
    const row = await this.repos[kind].findOne({ where: { id } });
    if (!row) throw new NotFoundException(`${kind} not found`);
    return row;
  }

  private async assertCodeFree(kind: ContentKind, projectId: string, code: string, selfId?: string) {
    const other = await this.repos[kind].findOne({ where: { projectId, code } });
    if (other && other.id !== selfId) throw new ConflictException(`Duplicate ${kind} code in this project`);
  }

  private async assertPhaseInProject(projectId: string, phaseId: unknown) {
    if (phaseId == null) return;
    const ph = await this.repos.phase.findOne({ where: { id: phaseId, projectId } });
    if (!ph) throw new BadRequestException('phaseId does not belong to this project');
  }

  private assertWeeks(start: unknown, end: unknown) {
    if (typeof start === 'number' && typeof end === 'number' && end < start) {
      throw new BadRequestException('weekEnd must be >= weekStart');
    }
  }

  async create(kind: ContentKind, projectId: string, dto: Record<string, any>) {
    if (kind === 'task') {
      await this.assertPhaseInProject(projectId, dto.phaseId);
      this.assertWeeks(dto.weekStart, dto.weekEnd);
    }
    if (CODED.includes(kind) && dto.code != null) await this.assertCodeFree(kind, projectId, dto.code);
    return this.save(kind, this.repos[kind].create({ ...dto, projectId }));
  }

  async update(kind: ContentKind, id: string, dto: Record<string, any>) {
    const row = await this.mustFind(kind, id);
    if (kind === 'task') {
      await this.assertPhaseInProject(row.projectId, dto.phaseId);
      this.assertWeeks('weekStart' in dto ? dto.weekStart : row.weekStart, 'weekEnd' in dto ? dto.weekEnd : row.weekEnd);
    }
    if (CODED.includes(kind) && dto.code != null && dto.code !== row.code) {
      await this.assertCodeFree(kind, row.projectId, dto.code, row.id);
    }
    const { projectId: _p, id: _i, ...rest } = dto;
    Object.assign(row, rest);
    return this.save(kind, row);
  }

  async remove(kind: ContentKind, id: string): Promise<void> {
    await this.mustFind(kind, id);
    if (kind === 'task') {
      const es = await this.entries.find({ where: { taskId: id } });
      await this.images.removeEntryFiles(es.map((e) => e.id));
    }
    await this.repos[kind].delete(id);
  }

  async setTaskDone(id: string, done: boolean) {
    const t = await this.mustFind('task', id);
    t.done = done;
    t.doneAt = done ? new Date() : null;
    return this.save('task', t);
  }

  async setDecisionChoice(id: string, chosen: string | null, notes: string) {
    const d = await this.mustFind('decision', id);
    if (chosen != null && !(d.options ?? []).includes(chosen)) {
      throw new BadRequestException('chosen must be one of the decision options');
    }
    d.chosen = chosen;
    d.notes = notes;
    return this.save('decision', d);
  }
}
