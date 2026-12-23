import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { IrPublicController } from './ir-public.controller';
import { IrService } from './ir.service';
import { IrAccessService } from './ir-access.service';

describe('IrPublicController', () => {
  const ID = '6aac5fc6-78a2-489b-8af1-9ddaec1a1f14';
  const ir = { press: jest.fn() };
  const access = { verify: jest.fn(async (k?: string) => k === 'good') };
  let app: INestApplication;

  beforeAll(async () => {
    const m = await Test.createTestingModule({
      controllers: [IrPublicController],
      providers: [{ provide: IrService, useValue: ir }, { provide: IrAccessService, useValue: access }],
    }).compile();
    app = m.createNestApplication();
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => { ir.press.mockReset().mockResolvedValue({ message: 'AC On sent' }); });

  const press = (id: string, key?: string) => {
    const r = request(app.getHttpServer()).post(`/public/ir/buttons/${id}/press`);
    return key ? r.set('X-IR-Key', key) : r;
  };

  it('rejects a missing or wrong key without pressing', async () => {
    await press(ID).expect(401);
    await press(ID, 'bad').expect(401);
    expect(ir.press).not.toHaveBeenCalled();
  });

  it('presses once with a good key', async () => {
    await press(ID, 'good').expect(200, { message: 'AC On sent' });
    expect(ir.press).toHaveBeenCalledTimes(1);
    expect(ir.press).toHaveBeenCalledWith(ID);
  });

  it('rejects a malformed id with 400', async () => {
    await press('abc', 'good').expect(400);
    expect(ir.press).not.toHaveBeenCalled();
  });
});
