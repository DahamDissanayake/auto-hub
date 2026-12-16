import {
  ConflictException, Injectable, RequestTimeoutException, ServiceUnavailableException,
} from '@nestjs/common';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const DEFAULT_LEARN_TIMEOUT_MS = 8000;

@Injectable()
export class IrDeviceService {
  private busy = false;

  private get rx() { return process.env.IR_RX_DEVICE ?? '/dev/lirc1'; }
  private get tx() { return process.env.IR_TX_DEVICE ?? '/dev/lirc0'; }

  private acquire() {
    if (this.busy) throw new ConflictException('IR device busy');
    this.busy = true;
  }

  /** Run ir-ctl, resolve with stdout on exit 0. Map spawn failures to 503. */
  private run(args: string[], timeoutMs?: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const proc = spawn('ir-ctl', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      let err = '';
      let timedOut = false;
      const timer = timeoutMs
        ? setTimeout(() => { timedOut = true; proc.kill('SIGTERM'); }, timeoutMs)
        : undefined;
      proc.stdout?.on('data', (d: Buffer) => { out += d.toString(); });
      proc.stderr?.on('data', (d: Buffer) => { err += d.toString(); });
      proc.on('error', (e: NodeJS.ErrnoException) => {
        if (timer) clearTimeout(timer);
        reject(new ServiceUnavailableException(`ir-ctl unavailable: ${e.message}`));
      });
      proc.on('close', (code: number | null) => {
        if (timer) clearTimeout(timer);
        if (timedOut) return reject(new RequestTimeoutException('No IR signal received'));
        if (code !== 0) return reject(new ServiceUnavailableException(`ir-ctl failed: ${err.trim() || `exit ${code}`}`));
        resolve(out);
      });
    });
  }

  async learn(timeoutMs = DEFAULT_LEARN_TIMEOUT_MS): Promise<number[]> {
    this.acquire();
    try {
      const out = await this.run(['-d', this.rx, '--mode2', '--one-shot', '-r'], timeoutMs);
      const timings = out.split('\n')
        .map((l) => /^(pulse|space)\s+(\d+)/.exec(l.trim()))
        .filter((m): m is RegExpExecArray => !!m)
        .map((m) => parseInt(m[2], 10));
      if (!timings.length) throw new RequestTimeoutException('No IR signal received');
      return timings;
    } finally {
      this.busy = false;
    }
  }

  async send(timings: number[], carrierHz: number): Promise<void> {
    this.acquire();
    const file = path.join(os.tmpdir(), `ir-${process.pid}-${Date.now()}.txt`);
    try {
      const body = timings.map((t, i) => (i % 2 === 0 ? `+${t}` : `-${t}`)).join(' ');
      fs.writeFileSync(file, body + '\n');
      await this.run(['-d', this.tx, `--carrier=${carrierHz}`, `--send=${file}`], 10000);
    } finally {
      this.busy = false;
      fs.rm(file, { force: true }, () => undefined);
    }
  }
}
