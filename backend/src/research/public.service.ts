import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ResearchDomain } from './entities/domain.entity';
import { ResearchProject } from './entities/project.entity';
import { ResearchTask } from './entities/task.entity';
import { ThreadEntry } from './entities/thread-entry.entity';
import { ProjectsService } from './projects.service';
import { ThreadService } from './thread.service';
import { ImageStorageService } from './image-storage.service';
import { normalizeHostname } from './hostname';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nf = () => new NotFoundException();
const log = new Logger('PublicService');
const swallow = (e: unknown): never => {
  if (!(e instanceof NotFoundException)) log.warn(`public lookup failed: ${e instanceof Error ? e.message : String(e)}`);
  throw nf();
};

@Injectable()
export class PublicService {
  constructor(
    @InjectRepository(ResearchDomain) private domains: Repository<ResearchDomain>,
    @InjectRepository(ResearchProject) private projects: Repository<ResearchProject>,
    @InjectRepository(ResearchTask) private tasks: Repository<ResearchTask>,
    @InjectRepository(ThreadEntry) private entries: Repository<ThreadEntry>,
    private projectsSvc: ProjectsService,
    private threads: ThreadService,
    readonly storage: ImageStorageService,
  ) {}

  private async isPublic(projectId: string) {
    const p = await this.projects.findOne({ where: { id: projectId } });
    return !!p && p.visibility === 'public';
  }

  async byHost(host: string) {
    let h: string;
    try { h = normalizeHostname(host); } catch { throw nf(); }
    try {
      const d = await this.domains.findOne({ where: { hostname: h } });
      if (!d || !(await this.isPublic(d.projectId))) throw nf();
      const { domains: _omit, ...rest } = await this.projectsSvc.get(d.projectId);
      return rest;
    } catch (e) { swallow(e); }
  }

  async thread(taskId: string) {
    if (!UUID_RE.test(taskId ?? '')) throw nf();
    try {
      const t = await this.tasks.findOne({ where: { id: taskId } });
      if (!t || !(await this.isPublic(t.projectId))) throw nf();
      const rows = await this.threads.list(taskId, false);
      return rows.map((r) => ({
        id: r.id, body: r.body, createdAt: r.createdAt, editedAt: r.editedAt,
        images: r.images.map((i) => ({ id: i.id, mimeType: i.mimeType, size: i.size, position: i.position })),
      }));
    } catch (e) { swallow(e); }
  }

  /** Returns the image row; throws 404 unless entry is visible and project public. */
  async image(imageId: string) {
    if (!UUID_RE.test(imageId ?? '')) throw nf();
    try {
      const row = await this.threads.imageFile(imageId);
      const e = await this.entries.findOne({ where: { id: row.entryId } });
      if (!e || e.hidden || !(await this.isPublic(e.projectId))) throw nf();
      return row;
    } catch (e) { swallow(e); }
  }
}
