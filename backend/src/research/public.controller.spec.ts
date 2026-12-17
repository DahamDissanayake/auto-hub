import { NotFoundException } from '@nestjs/common';
import { PublicController } from './public.controller';

describe('PublicController', () => {
  it('streams image with public headers', async () => {
    const { Readable } = require('stream');
    const svc: any = { image: jest.fn(async () => ({ fileName: 'f', mimeType: 'image/png' })) };
    const storage: any = { read: jest.fn(async () => ({ stream: Readable.from(['x']), mime: 'image/png' })) };
    const c = new PublicController(svc, storage);
    const h: any = {};
    const res: any = Object.assign(new (require('stream').PassThrough)(), { setHeader: (k: string, v: string) => { h[k] = v; } });
    await c.image('id', res);
    expect(h['Content-Type']).toBe('image/png');
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Cache-Control']).toBe('public, max-age=300');
  });
  it('maps missing file to 404', async () => {
    const svc: any = { image: jest.fn(async () => ({ fileName: 'f', mimeType: 'image/png' })) };
    const storage: any = { read: jest.fn(async () => { throw new NotFoundException(); }) };
    await expect(new PublicController(svc, storage).image('id', {} as any)).rejects.toBeInstanceOf(NotFoundException);
  });
});
