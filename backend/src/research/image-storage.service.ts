import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { createReadStream, ReadStream } from 'fs';
import { mkdir, stat, unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { EntryImage } from './entities/entry-image.entity';

export type UploadFile = { mimetype: string; size: number; buffer: Buffer };

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const EXT: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp',
};
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const STORED = /^[0-9a-f-]{36}\.(png|jpg|gif|webp)$/;

function magicOk(ext: string, b: Buffer): boolean {
  switch (ext) {
    case 'png': return b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
    case 'jpg': return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case 'gif': return b.length >= 4 && b.toString('latin1', 0, 4) === 'GIF8';
    case 'webp': return b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP';
  }
  return false;
}

@Injectable()
export class ImageStorageService {
  constructor(@InjectRepository(EntryImage) private images: Repository<EntryImage>) {}

  private dir() { return process.env.RESEARCH_DATA_DIR || './data/research'; }

  /** Returns the file extension; throws BadRequestException when invalid. */
  validate(file: UploadFile): string {
    const ext = EXT[file?.mimetype];
    if (!ext) throw new BadRequestException('Unsupported image type');
    if (!file.buffer || file.size > MAX_IMAGE_BYTES || file.buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException('Image exceeds 8 MB');
    }
    if (!magicOk(ext, file.buffer)) throw new BadRequestException('Image content does not match its type');
    return ext;
  }

  async save(file: UploadFile): Promise<string> {
    const ext = this.validate(file);
    const name = `${randomUUID()}.${ext}`;
    await mkdir(this.dir(), { recursive: true });
    await writeFile(join(this.dir(), name), file.buffer);
    return name;
  }

  async read(storedName: string): Promise<{ stream: ReadStream; mime: string }> {
    if (!STORED.test(storedName)) throw new NotFoundException();
    const mime = MIME[storedName.split('.').pop()!];
    try { await stat(join(this.dir(), storedName)); } catch { throw new NotFoundException(); }
    return { stream: createReadStream(join(this.dir(), storedName)), mime };
  }

  async remove(storedName: string): Promise<void> {
    if (!STORED.test(storedName)) return;
    try { await unlink(join(this.dir(), storedName)); } catch (e: any) { if (e?.code !== 'ENOENT') throw e; }
  }

  async removeEntryFiles(entryIds: string[]): Promise<void> {
    if (!entryIds.length) return;
    const rows = await this.images.find({ where: { entryId: In(entryIds) } });
    for (const r of rows) await this.remove(r.fileName);
  }
}
