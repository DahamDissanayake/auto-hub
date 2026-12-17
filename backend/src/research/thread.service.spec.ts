import { BadRequestException } from '@nestjs/common';
import { ThreadService } from './thread.service';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const good = () => ({ mimetype: 'image/png', size: PNG.length, buffer: PNG });
const bad = () => ({ mimetype: 'image/png', size: 3, buffer: Buffer.from('abc') });

function build(imgRows: any[] = [], entryRows: any[] = []) {
  const entries: any = {
    rows: entryRows,
    find: jest.fn(async (o: any) => entryRows.filter((e) => e.taskId === o.where.taskId && (o.where.hidden === undefined || e.hidden === o.where.hidden))),
    findOne: jest.fn(async (o: any) => entryRows.find((e) => e.id === o.where.id) ?? null),
    create: jest.fn((x: any) => ({ ...x })),
    save: jest.fn(async (x: any) => { if (!x.id) { x.id = 'e1'; x.createdAt = new Date(); } return x; }),
    delete: jest.fn(async () => undefined),
  };
  const images: any = {
    find: jest.fn(async () => imgRows),
    findOne: jest.fn(async () => null),
    count: jest.fn(async () => imgRows.length),
    create: jest.fn((x: any) => ({ ...x })),
    save: jest.fn(async (x: any) => x),
    delete: jest.fn(async () => undefined),
  };
  const tasks: any = { findOne: jest.fn(async () => ({ id: 't1', projectId: 'p1' })) };
  let n = 0;
  const storage: any = {
    validate: jest.fn((f: any) => { if (f.size === 3) throw new BadRequestException('bad'); return 'png'; }),
    save: jest.fn(async () => `n${n++}.png`),
    remove: jest.fn(async () => undefined),
    removeEntryFiles: jest.fn(async () => undefined),
  };
  return { svc: new ThreadService(entries, images, tasks, storage), entries, images, storage };
}

describe('ThreadService', () => {
  it('rejects an entry with empty body and no images', async () => {
    const { svc } = build();
    await expect(svc.add('t1', '  ', [])).rejects.toThrow(BadRequestException);
  });
  it('rejects an 11th image counting existing ones', async () => {
    const existing = Array.from({ length: 10 }, (_, i) => ({ id: 'i' + i, entryId: 'e1' }));
    const { svc } = build(existing, [{ id: 'e1', taskId: 't1', projectId: 'p1' }]);
    await expect(svc.addImages('e1', [good()] as any)).rejects.toThrow(BadRequestException);
  });
  it('one invalid file means no files are written', async () => {
    const { svc, storage, entries } = build();
    await expect(svc.add('t1', 'hi', [good(), bad()] as any)).rejects.toThrow(BadRequestException);
    expect(storage.save).not.toHaveBeenCalled();
    expect(entries.save).not.toHaveBeenCalled();
  });
  it('cleans up written files when a later step fails', async () => {
    const { svc, storage, images } = build();
    images.save.mockRejectedValueOnce(new Error('db'));
    await expect(svc.add('t1', 'hi', [good()] as any)).rejects.toThrow('db');
    expect(storage.remove).toHaveBeenCalledWith('n0.png');
  });
  it('remove deletes files then rows', async () => {
    const order: string[] = [];
    const { svc, entries, images, storage } = build([], [{ id: 'e1', taskId: 't1' }]);
    storage.removeEntryFiles.mockImplementation(async () => { order.push('files'); });
    images.delete.mockImplementation(async () => { order.push('imgrows'); });
    entries.delete.mockImplementation(async () => { order.push('entry'); });
    await svc.remove('e1');
    expect(order).toEqual(['files', 'imgrows', 'entry']);
  });
  it('list excludes hidden entries unless includeHidden', async () => {
    const { svc, entries } = build([], [
      { id: 'a', taskId: 't1', hidden: false, createdAt: new Date(1) },
      { id: 'b', taskId: 't1', hidden: true, createdAt: new Date(2) },
    ]);
    await svc.list('t1', false);
    expect(entries.find.mock.calls[0][0].where.hidden).toBe(false);
    const all = await svc.list('t1', true);
    expect(all.map((e: any) => e.id)).toEqual(['b', 'a']);
  });
  it('edit rejects empty body when entry has no images', async () => {
    const { svc, images } = build([], [{ id: 'e1', taskId: 't1' }]);
    images.count.mockResolvedValue(0);
    await expect(svc.edit('e1', '  ')).rejects.toThrow(BadRequestException);
  });
  it('edit allows empty body when entry has an image', async () => {
    const { svc, images } = build([], [{ id: 'e1', taskId: 't1' }]);
    images.count.mockResolvedValue(1);
    await expect(svc.edit('e1', '')).resolves.toBeDefined();
  });
});
