import 'reflect-metadata';
import { ContentController } from './content.controller';

describe('ContentController', () => {
  const svc: any = { create: jest.fn(), update: jest.fn(), remove: jest.fn(), setTaskDone: jest.fn(), setDecisionChoice: jest.fn() };
  const c = new ContentController(svc);
  it('delegates routes to the service', async () => {
    c.createPhase('p', { name: 'n' } as any); expect(svc.create).toHaveBeenCalledWith('phase', 'p', { name: 'n' });
    c.createTask('p', { code: 'a' } as any); expect(svc.create).toHaveBeenCalledWith('task', 'p', { code: 'a' });
    c.createGate('p', {} as any); expect(svc.create).toHaveBeenCalledWith('gate', 'p', {});
    c.createDecision('p', {} as any); expect(svc.create).toHaveBeenCalledWith('decision', 'p', {});
    c.createSuite('p', {} as any); expect(svc.create).toHaveBeenCalledWith('suite', 'p', {});
    c.updateTask('1', { title: 'x' } as any); expect(svc.update).toHaveBeenCalledWith('task', '1', { title: 'x' });
    c.updatePhase('1', {} as any); c.updateGate('1', {} as any); c.updateDecision('1', {} as any); c.updateSuite('1', {} as any);
    expect(svc.update).toHaveBeenCalledTimes(5);
    await c.removeTask('1'); expect(svc.remove).toHaveBeenCalledWith('task', '1');
    await c.removePhase('1'); await c.removeGate('1'); await c.removeDecision('1'); await c.removeSuite('1');
    expect(svc.remove).toHaveBeenCalledTimes(5);
    c.done('1', { done: true }); expect(svc.setTaskDone).toHaveBeenCalledWith('1', true);
    c.choice('1', { chosen: 'a' }); expect(svc.setDecisionChoice).toHaveBeenCalledWith('1', 'a', '');
    c.choice('1', { chosen: null, notes: 'n' }); expect(svc.setDecisionChoice).toHaveBeenCalledWith('1', null, 'n');
  });
});
