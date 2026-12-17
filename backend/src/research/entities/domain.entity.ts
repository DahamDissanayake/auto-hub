import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_domains')
export class ResearchDomain {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column()
  hostname: string;
}
