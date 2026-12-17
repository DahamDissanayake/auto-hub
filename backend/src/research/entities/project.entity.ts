import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_projects')
export class ResearchProject {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  slug: string;

  @Column({ type: 'text', default: '' })
  summary: string;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate: string | null;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate: string | null;

  @Column({ name: 'deadline_label', type: 'varchar', nullable: true })
  deadlineLabel: string | null;

  @Column({ name: 'deadline_date', type: 'date', nullable: true })
  deadlineDate: string | null;

  @Column({ name: 'repo_url', type: 'varchar', nullable: true })
  repoUrl: string | null;

  @Column({ type: 'varchar', default: 'hidden' })
  visibility: 'public' | 'hidden';

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;
}
