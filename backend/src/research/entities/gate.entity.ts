import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_gates')
export class ResearchGate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column()
  code: string;

  @Column()
  name: string;

  @Column({ type: 'date', nullable: true })
  date: string | null;

  @Column({ name: 'pass_criteria', type: 'text', default: '' })
  passCriteria: string;

  @Column({ type: 'text', default: '' })
  fallback: string;

  @Column({ name: 'task_codes', type: 'jsonb', default: () => "'[]'" })
  taskCodes: string[];
}
