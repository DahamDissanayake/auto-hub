import { EventEmitter } from 'events';
import * as fs from 'fs';
import {
  ConflictException, RequestTimeoutException, ServiceUnavailableException,
} from '@nestjs/common';

jest.mock('child_process', () => ({ spawn: jest.fn() }));
import { spawn } from 'child_process';
import { IrDeviceService } from './ir-device.service';

type FakeProc = EventEmitter & { stdout: EventEmitter; stderr: EventEmitter; kill: jest.Mock };

function fakeProc(): FakeProc {
  const p = new EventEmitter() as FakeProc;
  p.stdout = new EventEmitter();
  p.stderr = new EventEmitter();
  p.kill = jest.fn(() => { p.emit('close', null); });
  return p;
}

describe('IrDeviceService', () => {
  let svc: IrDeviceService;
  const spawnMock = spawn as unknown as jest.Mock;

  beforeEach(() => {
    spawnMock.mockReset();
    process.env.IR_RX_DEVICE = '/dev/lirc1';
    process.env.IR_TX_DEVICE = '/dev/lirc0';
    svc = new IrDeviceService();
  });

  it('parses ir-ctl mode2 output into a timings array', async () => {
    const p = fakeProc();
    spawnMock.mockReturnValue(p);
    const result = svc.learn(2000);
    p.stdout.emit('data', Buffer.from('pulse 9000\nspace 4500\npulse 560\ntimeout 12000\n'));
    p.emit('close', 0);
    await expect(result).resolves.toEqual([9000, 4500, 560]);
    expect(spawnMock).toHaveBeenCalledWith(
      'ir-ctl', expect.arrayContaining(['-d', '/dev/lirc1', '--mode2', '--one-shot', '-r']), expect.anything());
  });

  it('rejects a second operation with busy while one is running', async () => {
    spawnMock.mockReturnValue(fakeProc());
    const first = svc.learn(2000).catch(() => undefined);
    await expect(svc.learn(2000)).rejects.toBeInstanceOf(ConflictException);
    await expect(svc.send([560, 560, 560], 38000)).rejects.toBeInstanceOf(ConflictException);
    (spawnMock.mock.results[0].value as FakeProc).emit('close', 0);
    await first;
  });

  it('times out with no signal and releases the lock', async () => {
    const p = fakeProc();
    spawnMock.mockReturnValueOnce(p);
    await expect(svc.learn(30)).rejects.toBeInstanceOf(RequestTimeoutException);
    expect(p.kill).toHaveBeenCalled();
    const p2 = fakeProc();
    spawnMock.mockReturnValueOnce(p2);
    const again = svc.learn(2000);
    p2.stdout.emit('data', Buffer.from('pulse 100\n'));
    p2.emit('close', 0);
    await expect(again).resolves.toEqual([100]);
  });

  it('send writes a +pulse -space file and passes carrier and tx device', async () => {
    const p = fakeProc();
    let fileBody = '';
    spawnMock.mockImplementation((_c: string, args: string[]) => {
      const f = args.find((a) => a.startsWith('--send='))!.slice(7);
      fileBody = fs.readFileSync(f, 'utf8');
      setImmediate(() => p.emit('close', 0));
      return p;
    });
    await svc.send([560, 560, 560], 36000);
    const args = spawnMock.mock.calls[0][1] as string[];
    expect(args).toEqual(expect.arrayContaining(['-d', '/dev/lirc0', '--carrier=36000']));
    expect(fileBody.trim()).toBe('+560 -560 +560');
  });

  it('reports a missing ir-ctl as service unavailable', async () => {
    const p = fakeProc();
    spawnMock.mockReturnValue(p);
    const r = svc.learn(2000);
    p.emit('error', Object.assign(new Error('spawn ir-ctl ENOENT'), { code: 'ENOENT' }));
    await expect(r).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
