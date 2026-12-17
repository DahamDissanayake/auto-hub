import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ResearchController, UpdateProjectDto } from './research.controller';

describe('ResearchController', () => {
  const svc: any = {
    list: jest.fn(), create: jest.fn(), get: jest.fn(), update: jest.fn(), remove: jest.fn(),
    addResource: jest.fn(), removeResource: jest.fn(), addDomain: jest.fn(), removeDomain: jest.fn(),
  };
  const c = new ResearchController(svc);
  it('delegates routes to the service', async () => {
    c.list(); expect(svc.list).toHaveBeenCalled();
    c.create({ name: 'a' } as any); expect(svc.create).toHaveBeenCalledWith({ name: 'a' });
    c.get('1'); expect(svc.get).toHaveBeenCalledWith('1');
    c.update('1', { name: 'b' } as any); expect(svc.update).toHaveBeenCalledWith('1', { name: 'b' });
    await c.remove('1'); expect(svc.remove).toHaveBeenCalledWith('1');
    c.addResource('1', { label: 'l', url: 'https://x.io' }); expect(svc.addResource).toHaveBeenCalledWith('1', { label: 'l', url: 'https://x.io' });
    await c.removeResource('1', 'r'); expect(svc.removeResource).toHaveBeenCalledWith('1', 'r');
    c.addDomain('1', { hostname: 'a.com' }); expect(svc.addDomain).toHaveBeenCalledWith('1', 'a.com');
    await c.removeDomain('1', 'd'); expect(svc.removeDomain).toHaveBeenCalledWith('1', 'd');
  });

  it('validates repoUrl as http/https, allowing null or empty', async () => {
    const bad = await validate(plainToInstance(UpdateProjectDto, { repoUrl: 'ftp://x.io/a' }));
    expect(bad.length).toBe(1);
    for (const v of [null, '', 'https://github.com/a/b']) {
      expect(await validate(plainToInstance(UpdateProjectDto, { repoUrl: v }))).toHaveLength(0);
    }
  });
});
