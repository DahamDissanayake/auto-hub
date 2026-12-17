import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

const PID = 'project_id uuid NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE';

const DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS research_projects (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     name varchar NOT NULL,
     slug varchar NOT NULL UNIQUE,
     summary text NOT NULL DEFAULT '',
     start_date date,
     end_date date,
     deadline_label varchar,
     deadline_date date,
     repo_url varchar,
     visibility varchar NOT NULL DEFAULT 'hidden',
     created_at timestamptz NOT NULL DEFAULT now())`,
  `CREATE TABLE IF NOT EXISTS research_phases (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     position int NOT NULL DEFAULT 0,
     name varchar NOT NULL,
     week varchar,
     lede text NOT NULL DEFAULT '',
     gate_code varchar,
     art text)`,
  `CREATE TABLE IF NOT EXISTS research_tasks (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     phase_id uuid REFERENCES research_phases(id) ON DELETE SET NULL,
     code varchar NOT NULL,
     title varchar NOT NULL,
     workstream varchar,
     depends_on jsonb NOT NULL DEFAULT '[]',
     week_start int,
     week_end int,
     effort_days numeric,
     critical boolean NOT NULL DEFAULT false,
     two_person boolean NOT NULL DEFAULT false,
     steps jsonb NOT NULL DEFAULT '[]',
     tests text NOT NULL DEFAULT '',
     done_when text NOT NULL DEFAULT '',
     gate_code varchar,
     decision_codes jsonb NOT NULL DEFAULT '[]',
     suite_codes jsonb NOT NULL DEFAULT '[]',
     done boolean NOT NULL DEFAULT false,
     done_at timestamptz,
     UNIQUE (project_id, code))`,
  `CREATE TABLE IF NOT EXISTS research_gates (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     code varchar NOT NULL,
     name varchar NOT NULL,
     date date,
     pass_criteria text NOT NULL DEFAULT '',
     fallback text NOT NULL DEFAULT '',
     task_codes jsonb NOT NULL DEFAULT '[]',
     UNIQUE (project_id, code))`,
  `CREATE TABLE IF NOT EXISTS research_decisions (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     code varchar NOT NULL,
     title varchar NOT NULL,
     options jsonb NOT NULL DEFAULT '[]',
     measure text NOT NULL DEFAULT '',
     pick_rule text NOT NULL DEFAULT '',
     task_codes jsonb NOT NULL DEFAULT '[]',
     chosen varchar,
     notes text NOT NULL DEFAULT '',
     UNIQUE (project_id, code))`,
  `CREATE TABLE IF NOT EXISTS research_suites (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     code varchar NOT NULL,
     title varchar NOT NULL,
     covers text NOT NULL DEFAULT '',
     measured text NOT NULL DEFAULT '',
     pass_line text NOT NULL DEFAULT '',
     runs text NOT NULL DEFAULT '',
     UNIQUE (project_id, code))`,
  `CREATE TABLE IF NOT EXISTS research_thread_entries (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     task_id uuid NOT NULL REFERENCES research_tasks(id) ON DELETE CASCADE,
     body text NOT NULL DEFAULT '',
     hidden boolean NOT NULL DEFAULT false,
     created_at timestamptz NOT NULL DEFAULT now(),
     edited_at timestamptz)`,
  `CREATE TABLE IF NOT EXISTS research_entry_images (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     entry_id uuid NOT NULL REFERENCES research_thread_entries(id) ON DELETE CASCADE,
     file_name varchar NOT NULL,
     mime_type varchar NOT NULL,
     size int NOT NULL,
     position int NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS research_resources (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     label varchar NOT NULL,
     url varchar NOT NULL,
     position int NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS research_domains (
     id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
     ${PID},
     hostname varchar NOT NULL UNIQUE)`,
];

@Injectable()
export class ResearchSchemaService implements OnModuleInit {
  constructor(private readonly ds: DataSource) {}

  async onModuleInit() {
    for (const sql of DDL) await this.ds.query(sql);
  }
}
