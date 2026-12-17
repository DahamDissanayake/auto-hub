import { ThreadController } from './thread.controller';

describe('ThreadController', () => {
  const svc: any = {
    list: jest.fn(async () => []), add: jest.fn(async () => ({})), edit: jest.fn(async () => ({})),
    setHidden: jest.fn(async () => ({})), imageFile: jest.fn(async () => ({ fileName: 'x.png', mimeType: 'image/png' })), remove: jest.fn(async () => undefined),
  };
  const storage: any = { read: jest.fn() };
  const c = new ThreadController(svc, storage);
  it('list includes hidden for the authenticated route', async () => {
    await c.list('t1');
    expect(svc.list).toHaveBeenCalledWith('t1', true);
  });
  it('hide passes the flag', async () => {
    await c.hide('e1', { hidden: true } as any);
    expect(svc.setHidden).toHaveBeenCalledWith('e1', true);
  });
  it('image streams with stored mime and private cache', async () => {
    const pipe = jest.fn();
    const on = jest.fn();
    storage.read.mockResolvedValue({ stream: { pipe, on }, mime: 'image/png' });
    const res: any = { setHeader: jest.fn() };
    await c.image('i1', res);
    expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'image/png');
    expect(res.setHeader).toHaveBeenCalledWith('Cache-Control', 'private');
    expect(pipe).toHaveBeenCalledWith(res);
    expect(res.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
  });
  it('a stream error ends the response without throwing', async () => {
    let handler: any;
    storage.read.mockResolvedValue({ stream: { pipe: jest.fn(), on: (_: string, h: any) => { handler = h; } }, mime: 'image/png' });
    const res: any = { setHeader: jest.fn(), end: jest.fn(), destroy: jest.fn(), headersSent: false };
    await c.image('i1', res);
    expect(() => handler(new Error('x'))).not.toThrow();
    expect(res.statusCode).toBe(404);
    expect(res.end).toHaveBeenCalled();
  });
});
