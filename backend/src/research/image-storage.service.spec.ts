import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mkdtempSync, readdirSync, rmSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { ImageStorageService } from './image-storage.service';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

describe('ImageStorageService', () => {
  let dir: string;
  let svc: ImageStorageService;
  const imgRepo: any = { find: jest.fn(async () => []) };
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'rs-'));
    process.env.RESEARCH_DATA_DIR = join(dir, 'sub');
    svc = new ImageStorageService(imgRepo);
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('rejects text/html mime', () => {
    expect(() => svc.validate({ mimetype: 'text/html', size: 5, buffer: Buffer.from('<html>') })).toThrow(BadRequestException);
  });
  it('rejects png mime with non-png bytes', () => {
    expect(() => svc.validate({ mimetype: 'image/png', size: 8, buffer: Buffer.from('<script>') })).toThrow(BadRequestException);
  });
  it('rejects file over 8 MB', () => {
    const big = Buffer.concat([PNG, Buffer.alloc(8 * 1024 * 1024)]);
    expect(() => svc.validate({ mimetype: 'image/png', size: big.length, buffer: big })).toThrow(BadRequestException);
  });
  it('accepts a real 1x1 png', () => {
    expect(svc.validate({ mimetype: 'image/png', size: PNG.length, buffer: PNG })).toBe('png');
  });
  it('saved name is a uuid plus extension, ignoring client file name', async () => {
    const name = await svc.save({ mimetype: 'image/png', size: PNG.length, buffer: PNG, originalname: '../../evil.php' } as any);
    expect(name).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(readdirSync(process.env.RESEARCH_DATA_DIR!)).toEqual([name]);
    await svc.remove(name);
    expect(existsSync(join(process.env.RESEARCH_DATA_DIR!, name))).toBe(false);
  });
  it('read throws NotFound when the file is missing', async () => {
    await expect(svc.read('00000000-0000-0000-0000-000000000000.png')).rejects.toThrow(NotFoundException);
  });
  it('read rejects path-like names', async () => {
    await expect(svc.read('../x.png')).rejects.toThrow();
  });
});
