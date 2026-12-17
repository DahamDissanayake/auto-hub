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

describe('PublicController stream error', () => {
  it('404s without cache headers when the stream errors before data', async () => {
    const { PassThrough } = require('stream');
    const src = new PassThrough();
    const svc: any = { image: jest.fn(async () => ({ fileName: 'f', mimeType: 'image/png' })) };
    const storage: any = { read: jest.fn(async () => ({ stream: src, mime: 'image/png' })) };
    const h: any = {};
    const res: any = Object.assign(new PassThrough(), {
      headersSent: false, setHeader: (k: string, v: string) => { h[k] = v; }, removeHeader: (k: string) => { delete h[k]; },
    });
    res.end = jest.fn();
    await new PublicController(svc, storage).image('id', res);
    expect(h['Vary']).toBe('X-Research-Site-Key');
    src.emit('error', new Error('x'));
    expect(res.statusCode).toBe(404);
    expect(h['Cache-Control']).toBeUndefined();
    expect(res.end).toHaveBeenCalled();
  });
  it('destroys the stream on client close', async () => {
    const { PassThrough } = require('stream');
    const src = new PassThrough();
    const svc: any = { image: jest.fn(async () => ({ fileName: 'f', mimeType: 'image/png' })) };
    const storage: any = { read: jest.fn(async () => ({ stream: src, mime: 'image/png' })) };
    const res: any = Object.assign(new PassThrough(), { setHeader: () => undefined, removeHeader: () => undefined });
    await new PublicController(svc, storage).image('id', res);
    res.emit('close');
    expect(src.destroyed).toBe(true);
  });
});
