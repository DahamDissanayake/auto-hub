import { Test } from '@nestjs/testing';
import { IrController } from './ir.controller';
import { IrService } from './ir.service';
import { IrAccessService } from './ir-access.service';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';

describe('IrController', () => {
  const svc = {
    listRemotes: jest.fn().mockResolvedValue([]), createRemote: jest.fn(), deleteRemote: jest.fn(),
    learn: jest.fn(), addButton: jest.fn(), deleteButton: jest.fn(), send: jest.fn(),
  };
  const access = { status: jest.fn(), create: jest.fn(), revoke: jest.fn() };
  let c: IrController;
  beforeEach(async () => {
    jest.clearAllMocks();
    c = (await Test.createTestingModule({
      controllers: [IrController], providers: [{ provide: IrService, useValue: svc }, { provide: IrAccessService, useValue: access }],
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

  it('manages the phone key through login-protected routes only', async () => {
    access.create.mockResolvedValue({ key: 'ir_x' });
    await c.keyStatus();
    await expect(c.createKey()).resolves.toEqual({ key: 'ir_x' });
    await c.revokeKey();
    expect(access.status).toHaveBeenCalled();
    expect(access.revoke).toHaveBeenCalled();
    for (const h of [IrController, c.keyStatus, c.createKey, c.revokeKey]) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, h)).toBeUndefined();
    }
  });
});
