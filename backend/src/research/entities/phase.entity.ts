import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_phases')
export class ResearchPhase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ type: 'int', default: 0 })
  position: number;

  @Column()
  name: string;

  @Column({ type: 'varchar', nullable: true })
  week: string | null;

  @Column({ type: 'text', default: '' })
  lede: string;

  @Column({ name: 'gate_code', type: 'varchar', nullable: true })
  gateCode: string | null;

  @Column({ type: 'text', nullable: true })
  art: string | null;
}
