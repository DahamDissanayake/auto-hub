import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';

@Entity('research_resources')
export class ResearchResource {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id', type: 'uuid' })
  projectId: string;

  @Column()
  label: string;

  @Column()
  url: string;

  @Column({ type: 'int', default: 0 })
  position: number;
}
