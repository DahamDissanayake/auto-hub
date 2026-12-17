import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_tasks')
export class ResearchTask {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column({ name: 'phase_id', type: 'uuid', nullable: true })
  phaseId: string | null;

  @Column()
  code: string;

  @Column()
  title: string;

  @Column({ type: 'varchar', nullable: true })
  workstream: string | null;

  @Column({ name: 'depends_on', type: 'jsonb', default: () => "'[]'" })
  dependsOn: string[];

  @Column({ name: 'week_start', type: 'int', nullable: true })
  weekStart: number | null;

  @Column({ name: 'week_end', type: 'int', nullable: true })
  weekEnd: number | null;

  @Column({ name: 'effort_days', type: 'numeric', nullable: true, transformer: { to: (v: number | null) => v, from: (v: string | null) => (v == null ? null : Number(v)) } })
  effortDays: number | null;

  @Column({ default: false })
  critical: boolean;

  @Column({ name: 'two_person', default: false })
  twoPerson: boolean;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  steps: string[];

  @Column({ type: 'text', default: '' })
  tests: string;

  @Column({ name: 'done_when', type: 'text', default: '' })
  doneWhen: string;

  @Column({ name: 'gate_code', type: 'varchar', nullable: true })
  gateCode: string | null;

  @Column({ name: 'decision_codes', type: 'jsonb', default: () => "'[]'" })
  decisionCodes: string[];

  @Column({ name: 'suite_codes', type: 'jsonb', default: () => "'[]'" })
  suiteCodes: string[];

  @Column({ default: false })
  done: boolean;

  @Column({ name: 'done_at', type: 'timestamptz', nullable: true })
  doneAt: Date | null;
}
