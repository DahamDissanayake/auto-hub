import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_decisions')
export class ResearchDecision {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column()
  code: string;

  @Column()
  title: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  options: string[];

  @Column({ type: 'text', default: '' })
  measure: string;

  @Column({ name: 'pick_rule', type: 'text', default: '' })
  pickRule: string;

  @Column({ name: 'task_codes', type: 'jsonb', default: () => "'[]'" })
  taskCodes: string[];

  @Column({ type: 'varchar', nullable: true })
  chosen: string | null;

  @Column({ type: 'text', default: '' })
  notes: string;
}
