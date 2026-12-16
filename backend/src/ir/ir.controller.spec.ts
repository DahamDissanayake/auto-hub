import { Test } from '@nestjs/testing';
import { IrController } from './ir.controller';
import { IrService } from './ir.service';

describe('IrController', () => {
  const svc = {
    listRemotes: jest.fn().mockResolvedValue([]), createRemote: jest.fn(), deleteRemote: jest.fn(),
    learn: jest.fn(), addButton: jest.fn(), deleteButton: jest.fn(), send: jest.fn(),
  };
  let c: IrController;
  beforeEach(async () => {
    jest.clearAllMocks();
    c = (await Test.createTestingModule({
      controllers: [IrController], providers: [{ provide: IrService, useValue: svc }],
    }).compile()).get(IrController);
  });

  it('delegates remotes, buttons, learn and send to the service', async () => {
    await c.remotes();
    await c.createRemote({ name: 'TV' });
    await c.addButton('r1', { label: 'Power', timings: [1, 2, 3] });
    await c.learn();
    await c.send('b1', { repeat: 2 });
    await c.deleteButton('b1');
    await c.deleteRemote('r1');
    expect(svc.createRemote).toHaveBeenCalledWith('TV');
    expect(svc.addButton).toHaveBeenCalledWith('r1', { label: 'Power', timings: [1, 2, 3] });
    expect(svc.send).toHaveBeenCalledWith('b1', 2);
    expect(svc.deleteRemote).toHaveBeenCalledWith('r1');
  });
});
