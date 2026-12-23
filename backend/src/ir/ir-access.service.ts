import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import { IrAccessKey } from './entities/ir-access-key.entity';

const ROW_ID = 1;
const hash = (key: string) => createHash('sha256').update(key).digest('hex');

@Injectable()
export class IrAccessService implements OnModuleInit {
  constructor(
    @InjectRepository(IrAccessKey) private readonly keys: Repository<IrAccessKey>,
    private readonly ds: DataSource,
  ) {}

  async onModuleInit() {
    await this.ds.query(
      `CREATE TABLE IF NOT EXISTS ir_access_key (
         id int PRIMARY KEY CHECK (id = 1),
         key_hash varchar NOT NULL,
         created_at timestamptz NOT NULL,
         last_used_at timestamptz)`);
  }

  private row() {
    return this.keys.findOne({ where: { id: ROW_ID } });
  }

  async status() {
    const row = await this.row();
    return { active: !!row, createdAt: row?.createdAt ?? null, lastUsedAt: row?.lastUsedAt ?? null };
  }

  /** Replaces any existing key. The plain key is returned here and never stored. */
  async create() {
    const key = `ir_${randomBytes(32).toString('base64url')}`;
    await this.keys.save({ id: ROW_ID, keyHash: hash(key), createdAt: new Date(), lastUsedAt: null });
    return { key };
  }

  async revoke() {
    await this.keys.delete({ id: ROW_ID });
  }

  async verify(key: string | undefined) {
    if (!key) return false;
    const row = await this.row();
    if (!row) return false;
    const got = Buffer.from(hash(key));
    const want = Buffer.from(row.keyHash);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return false;
    // Matching on the hash keeps a replaced key from marking the new one as used.
    await this.keys.update({ id: ROW_ID, keyHash: row.keyHash }, { lastUsedAt: new Date() });
    return true;
  }
}
