import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ThreadEntry } from './entities/thread-entry.entity';
import { EntryImage } from './entities/entry-image.entity';
import { ResearchTask } from './entities/task.entity';
import { ImageStorageService, UploadFile } from './image-storage.service';

export const MAX_IMAGES_PER_ENTRY = 10;

export type ThreadEntryView = ThreadEntry & {
  images: { id: string; mimeType: string; size: number; position: number }[];
};

@Injectable()
export class ThreadService {
  constructor(
    @InjectRepository(ThreadEntry) private entries: Repository<ThreadEntry>,
    @InjectRepository(EntryImage) private images: Repository<EntryImage>,
    @InjectRepository(ResearchTask) private tasks: Repository<ResearchTask>,
    private storage: ImageStorageService,
  ) {}

  async list(taskId: string, includeHidden: boolean): Promise<ThreadEntryView[]> {
    const where: any = { taskId };
    if (!includeHidden) where.hidden = false;
    const rows = await this.entries.find({ where });
    rows.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    const imgs = rows.length ? await this.images.find({ where: { entryId: In(rows.map((r) => r.id)) } }) : [];
    return rows.map((r) => ({
      ...r,
      images: imgs.filter((i) => i.entryId === r.id)
        .sort((a, b) => a.position - b.position)
        .map((i) => ({ id: i.id, mimeType: i.mimeType, size: i.size, position: i.position })),
    }));
  }

  async add(taskId: string, body: string, files: UploadFile[]): Promise<ThreadEntryView> {
    const task = await this.tasks.findOne({ where: { id: taskId } });
    if (!task) throw new NotFoundException('Task not found');
    const text = (body ?? '').trim();
    files = files ?? [];
    if (!text && !files.length) throw new BadRequestException('Entry needs text or images');
    if (files.length > MAX_IMAGES_PER_ENTRY) throw new BadRequestException('At most 10 images per entry');
    files.forEach((f) => this.storage.validate(f));
    const entry = await this.entries.save(this.entries.create({ projectId: task.projectId, taskId, body: text }));
    try {
      await this.attach(entry, files, 0);
    } catch (e) {
      await this.entries.delete({ id: entry.id });
      throw e;
    }
    return (await this.list(taskId, true)).find((x) => x.id === entry.id)!;
  }

  /** Writes files and rows; removes already-written files if any step fails. */
  private async attach(entry: ThreadEntry, files: UploadFile[], startPos: number) {
    const written: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const name = await this.storage.save(files[i]);
        written.push(name);
        await this.images.save(this.images.create({
          projectId: entry.projectId, entryId: entry.id, fileName: name,
          mimeType: files[i].mimetype, size: files[i].size, position: startPos + i,
        }));
      }
    } catch (e) {
      for (const n of written) await this.storage.remove(n).catch(() => undefined);
      await this.images.delete({ entryId: entry.id, fileName: In(written) } as any).catch(() => undefined);
      throw e;
    }
  }

  private async get(entryId: string) {
    const e = await this.entries.findOne({ where: { id: entryId } });
    if (!e) throw new NotFoundException('Entry not found');
    return e;
  }

  async imageFile(imageId: string) {
    const row = await this.images.findOne({ where: { id: imageId } });
    if (!row) throw new NotFoundException('Image not found');
    return row;
  }

  async edit(entryId: string, body: string) {
    const e = await this.get(entryId);
    const text = (body ?? '').trim();
    if (!text && (await this.images.count({ where: { entryId } })) === 0) {
      throw new BadRequestException('Entry needs text or images');
    }
    e.body = body ?? '';
    e.editedAt = new Date();
    return this.entries.save(e);
  }

  async setHidden(entryId: string, hidden: boolean) {
    const e = await this.get(entryId);
    e.hidden = hidden;
    return this.entries.save(e);
  }

  async remove(entryId: string): Promise<void> {
    await this.get(entryId);
    await this.storage.removeEntryFiles([entryId]);
    await this.images.delete({ entryId });
    await this.entries.delete({ id: entryId });
  }

  async addImages(entryId: string, files: UploadFile[]) {
    const e = await this.get(entryId);
    files = files ?? [];
    if (!files.length) throw new BadRequestException('No images provided');
    const existing = await this.images.count({ where: { entryId } });
    if (existing + files.length > MAX_IMAGES_PER_ENTRY) throw new BadRequestException('At most 10 images per entry');
    files.forEach((f) => this.storage.validate(f));
    await this.attach(e, files, existing);
    return (await this.list(e.taskId, true)).find((x) => x.id === entryId)!;
  }
}
