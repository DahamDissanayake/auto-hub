import { Column, Entity, PrimaryColumn } from 'typeorm';

/** At most one row (id = 1): the key iPhone Shortcuts use to press IR buttons. */
@Entity('ir_access_key')
export class IrAccessKey {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ name: 'key_hash', type: 'varchar' })
  keyHash: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'last_used_at', type: 'timestamptz', nullable: true })
  lastUsedAt: Date | null;
}
