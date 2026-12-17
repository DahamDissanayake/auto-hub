import { ResearchSchemaService } from './research-schema.service';

const TABLES = [
  'research_projects', 'research_phases', 'research_tasks', 'research_gates',
  'research_decisions', 'research_suites', 'research_thread_entries',
  'research_entry_images', 'research_resources', 'research_domains',
];

describe('ResearchSchemaService', () => {
  it('creates all tables with cascades and unique codes', async () => {
    const ds = { query: jest.fn().mockResolvedValue(undefined) };
    await new ResearchSchemaService(ds as any).onModuleInit();
    const sql = ds.query.mock.calls.map((c) => c[0]).join('\n');
    for (const t of TABLES) expect(sql).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${t}\\b`));
    expect(sql).toMatch(/ON DELETE CASCADE/);
    expect(sql).toMatch(/UNIQUE \(project_id, code\)/);
    expect(sql).toMatch(/hostname varchar NOT NULL UNIQUE/);
  });
});
