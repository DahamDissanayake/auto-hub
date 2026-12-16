import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('ir_buttons')
export class IrButton {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'remote_id', type: 'uuid' })
  remoteId: string;

  @Column()
  label: string;

  @Column({ name: 'carrier_hz', type: 'int', default: 38000 })
  carrierHz: number;

  @Column({ type: 'jsonb' })
  timings: number[];
}
