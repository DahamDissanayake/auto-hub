import {
  BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { IrRemote } from './entities/ir-remote.entity';
import { IrButton } from './entities/ir-button.entity';
import { IrDeviceService } from './ir-device.service';

const MAX_TIMINGS = 2000;
const MAX_REPEAT = 20;
const PRESS_RETRY_MS = 150;
const PRESS_WAIT_MS = 3000;

@Injectable()
export class IrService implements OnModuleInit {
  constructor(
    @InjectRepository(IrRemote) private readonly remotes: Repository<IrRemote>,
    @InjectRepository(IrButton) private readonly buttons: Repository<IrButton>,
    private readonly device: IrDeviceService,
    private readonly ds: DataSource,
  ) {}

  async onModuleInit() {
    await this.ds.query(
      `CREATE TABLE IF NOT EXISTS ir_remotes (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         name varchar NOT NULL UNIQUE)`);
    await this.ds.query(
      `CREATE TABLE IF NOT EXISTS ir_buttons (
         id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
         remote_id uuid NOT NULL REFERENCES ir_remotes(id) ON DELETE CASCADE,
         label varchar NOT NULL,
         carrier_hz int NOT NULL DEFAULT 38000,
         timings jsonb NOT NULL)`);
  }

  async listRemotes() {
    const remotes = await this.remotes.find({ order: { name: 'ASC' } });
    const buttons = await this.buttons.find({ order: { label: 'ASC' } });
    return remotes.map((r) => ({
      ...r,
      buttons: buttons.filter((b) => b.remoteId === r.id).map(({ id, label, carrierHz }) => ({ id, label, carrierHz })),
    }));
  }

  async createRemote(rawName: string) {
    const name = (rawName ?? '').trim();
    if (!name) throw new BadRequestException('Remote name is required');
    if (await this.remotes.findOne({ where: { name } })) {
      throw new BadRequestException(`Remote "${name}" already exists`);
    }
    return this.remotes.save({ name });
  }

  async deleteRemote(id: string) {
    if (!(await this.remotes.findOne({ where: { id } }))) throw new NotFoundException('Remote not found');
    await this.buttons.delete({ remoteId: id });
    await this.remotes.delete(id);
  }

  learn() {
    return this.device.learn().then((timings) => ({ timings }));
  }

  async addButton(remoteId: string, dto: { label: string; timings: number[]; carrierHz?: number }) {
    const label = (dto.label ?? '').trim();
    if (!label) throw new BadRequestException('Button label is required');
    const t = dto.timings;
    if (!Array.isArray(t) || t.length < 1 || t.length > MAX_TIMINGS
      || !t.every((n) => Number.isInteger(n) && n > 0)) {
      throw new BadRequestException(`timings must be 1-${MAX_TIMINGS} positive integers`);
    }
    if (!(await this.remotes.findOne({ where: { id: remoteId } }))) throw new NotFoundException('Remote not found');
    return this.buttons.save(this.buttons.create({ remoteId, label, timings: t, carrierHz: dto.carrierHz ?? 38000 }));
  }

  async deleteButton(id: string) {
    await this.buttons.delete(id);
  }

  async send(buttonId: string, repeat = 1) {
    if (!Number.isInteger(repeat) || repeat < 1 || repeat > MAX_REPEAT) {
      throw new BadRequestException(`repeat must be 1-${MAX_REPEAT}`);
    }
    const b = await this.buttons.findOne({ where: { id: buttonId } });
    if (!b) throw new NotFoundException('Button not found');
    for (let i = 0; i < repeat; i++) await this.device.send(b.timings, b.carrierHz);
  }

  /** One press that waits for a busy device, so quick taps from a phone all go through. */
  async press(buttonId: string) {
    const b = await this.buttons.findOne({ where: { id: buttonId } });
    if (!b) throw new NotFoundException('Button not found');
    const remote = await this.remotes.findOne({ where: { id: b.remoteId } });
    const deadline = Date.now() + PRESS_WAIT_MS;
    for (;;) {
      try {
        await this.device.send(b.timings, b.carrierHz);
        return { message: `${remote?.name ?? ''} ${b.label} sent`.trim() };
      } catch (e) {
        if (!(e instanceof ConflictException) || Date.now() >= deadline) throw e;
        await new Promise((r) => setTimeout(r, PRESS_RETRY_MS));
      }
    }
  }
}
