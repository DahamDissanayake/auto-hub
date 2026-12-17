import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_suites')
export class ResearchSuite {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column()
  code: string;

  @Column()
  title: string;

  @Column({ type: 'text', default: '' })
  covers: string;

  @Column({ type: 'text', default: '' })
  measured: string;

  @Column({ name: 'pass_line', type: 'text', default: '' })
  passLine: string;

  @Column({ type: 'text', default: '' })
  runs: string;
}
