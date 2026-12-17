import { NotFoundException } from '@nestjs/common';
import { PublicService } from './public.service';

const P = '11111111-1111-1111-1111-111111111111';
function build(o: { project?: any; domain?: any; task?: any; entry?: any; image?: any } = {}) {
  const domains: any = { findOne: jest.fn(async (q: any) => (o.domain && o.domain.hostname === q.where.hostname ? o.domain : null)) };
  const projects: any = { findOne: jest.fn(async () => o.project ?? null) };
  const tasks: any = { findOne: jest.fn(async () => o.task ?? null) };
  const entries: any = { findOne: jest.fn(async () => o.entry ?? null) };
  const projectsSvc: any = { get: jest.fn(async () => ({ id: P, name: 'n', domains: [{ hostname: 'x' }], phases: [], tasks: [], gates: [], decisions: [], suites: [], resources: [], stats: {} })) };
  const threads: any = {
    list: jest.fn(async () => []),
    imageFile: jest.fn(async () => { if (!o.image) throw new NotFoundException(); return o.image; }),
  };
  const storage: any = { read: jest.fn() };
  return { svc: new PublicService(domains, projects, tasks, entries, projectsSvc, threads, storage), domains, threads, projectsSvc };
}
const pub = { id: P, visibility: 'public' };
const hid = { id: P, visibility: 'hidden' };

describe('PublicService', () => {
  it('byHost normalizes Foo.Example.com:443.', async () => {
    const { svc, domains } = build({ domain: { hostname: 'foo.example.com', projectId: P }, project: pub });
    await svc.byHost('Foo.Example.com:443.');
    expect(domains.findOne).toHaveBeenCalledWith({ where: { hostname: 'foo.example.com' } });
  });
  it('byHost 404 for hidden project', async () => {
    const { svc } = build({ domain: { hostname: 'a.com', projectId: P }, project: hid });
    await expect(svc.byHost('a.com')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('byHost 404 for unknown host and malformed host', async () => {
    const { svc } = build();
    await expect(svc.byHost('a.com')).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.byHost('bad host!')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('byHost response has no domains field', async () => {
    const { svc } = build({ domain: { hostname: 'a.com', projectId: P }, project: pub });
    expect(await svc.byHost('a.com')).not.toHaveProperty('domains');
  });
  it('thread omits hidden entries', async () => {
    const { svc, threads } = build({ task: { id: 't', projectId: P }, project: pub });
    await svc.thread('22222222-2222-2222-2222-222222222222');
    expect(threads.list).toHaveBeenCalledWith('22222222-2222-2222-2222-222222222222', false);
  });
  it('thread 404 for a task of a hidden project, unknown task, bad uuid', async () => {
    await expect(build({ task: { id: 't', projectId: P }, project: hid }).svc.thread('22222222-2222-2222-2222-222222222222')).rejects.toBeInstanceOf(NotFoundException);
    await expect(build().svc.thread('22222222-2222-2222-2222-222222222222')).rejects.toBeInstanceOf(NotFoundException);
    await expect(build().svc.thread('zzz')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('image 404 for an image of a hidden entry', async () => {
    const { svc } = build({ image: { id: 'i', entryId: 'e', projectId: P, fileName: 'f' }, entry: { id: 'e', hidden: true }, project: pub });
    await expect(svc.image('33333333-3333-3333-3333-333333333333')).rejects.toBeInstanceOf(NotFoundException);
  });
  it('image 404 for hidden project; ok otherwise', async () => {
    const image = { id: 'i', entryId: 'e', projectId: P, fileName: 'f', mimeType: 'image/png' };
    await expect(build({ image, entry: { id: 'e', hidden: false }, project: hid }).svc.image('33333333-3333-3333-3333-333333333333')).rejects.toBeInstanceOf(NotFoundException);
    expect(await build({ image, entry: { id: 'e', hidden: false }, project: pub }).svc.image('33333333-3333-3333-3333-333333333333')).toBe(image);
  });
});

describe('PublicService uniform 404s and DTO', () => {
  const U = '33333333-3333-3333-3333-333333333333';
  const img = { id: 'i', entryId: 'e', projectId: P, fileName: 'f', mimeType: 'image/png' };
  it('image failures all yield identical responses', async () => {
    const cases = [
      build().svc.image(U), // unknown image
      build({ image: img, entry: { id: 'e', hidden: true }, project: pub }).svc.image(U),
      build({ image: img, entry: { id: 'e', hidden: false }, project: hid }).svc.image(U),
      build({ image: img, project: pub }).svc.image(U), // entry missing
      build().svc.image('nope'),
    ];
    const res = await Promise.all(cases.map((p) => p.then(() => 'ok', (e) => JSON.stringify([e.getStatus(), e.getResponse()]))));
    expect(new Set(res).size).toBe(1);
    expect(res[0]).toContain('404');
  });
  it('thread and byHost failures are identical', async () => {
    const T = '22222222-2222-2222-2222-222222222222';
    const t = await Promise.all([
      build().svc.thread(T), build({ task: { id: 't', projectId: P }, project: hid }).svc.thread(T), build().svc.thread('x'),
    ].map((p) => p.then(() => 'ok', (e) => JSON.stringify(e.getResponse()))));
    const h = await Promise.all([
      build().svc.byHost('a.com'), build({ domain: { hostname: 'a.com', projectId: P }, project: hid }).svc.byHost('a.com'), build().svc.byHost('bad host!'),
    ].map((p) => p.then(() => 'ok', (e) => JSON.stringify(e.getResponse()))));
    expect(new Set([...t, ...h]).size).toBe(1);
  });
  it('thread returns public DTO keys only', async () => {
    const T = '22222222-2222-2222-2222-222222222222';
    const b = build({ task: { id: 't', projectId: P }, project: pub });
    b.threads.list.mockResolvedValue([{ id: 'e', projectId: P, taskId: T, hidden: false, body: 'b', createdAt: new Date(), editedAt: null, images: [{ id: 'i', mimeType: 'image/png', size: 1, position: 0, extra: 1 }] }]);
    const out: any = await b.svc.thread(T);
    expect(Object.keys(out[0]).sort()).toEqual(['body', 'createdAt', 'editedAt', 'id', 'images']);
    expect(Object.keys(out[0].images[0]).sort()).toEqual(['id', 'mimeType', 'position', 'size']);
  });
});

describe('PublicService error logging', () => {
  it('logs non-404 errors and still returns the uniform 404', async () => {
    const { Logger } = require('@nestjs/common');
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const { svc, domains } = build();
    domains.findOne.mockRejectedValueOnce(new Error('db down'));
    await expect(svc.byHost('a.com')).rejects.toBeInstanceOf(NotFoundException);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('db down'));
    warn.mockClear();
    await expect(svc.byHost('b.com')).rejects.toBeInstanceOf(NotFoundException);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
