import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('ir_remotes')
export class IrRemote {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;
}
