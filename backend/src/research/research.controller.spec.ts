import { ResearchController } from './research.controller';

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
});
