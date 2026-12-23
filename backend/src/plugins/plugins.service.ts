import {
  Injectable, NotFoundException, BadRequestException, OnModuleInit, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { Plugin } from './entities/plugin.entity';
import { ExecutionStatus, PluginExecution } from './entities/plugin-execution.entity';
import { NotificationsService } from '../notifications/notifications.service';

// Written by the host-control plugin just before it takes the host down.
const HOST_FLAGS = ['.reboot-pending', '.shutdown-pending'];

// run() gives up after 60 s, so an older "running" row has no live process
// behind it, in this backend or in another one still being replaced.
// Compared in SQL: startedAt has no time zone and is only reliable there.
const NOT_LIVE = `"startedAt" < now() - interval '2 minutes'`;
const RECHECK_MS = 130_000;

@Injectable()
export class PluginsService implements OnModuleInit {
  private readonly logger = new Logger(PluginsService.name);
  readonly pluginDir: string;

  constructor(
    @InjectRepository(Plugin)
    private pluginRepo: Repository<Plugin>,
    @InjectRepository(PluginExecution)
    private executionRepo: Repository<PluginExecution>,
    private config: ConfigService,
    private notifications: NotificationsService,
  ) {
    this.pluginDir = config.get<string>('PLUGIN_DIR') ?? '/app/plugins';
  }

  private assertPathWithinPluginDir(resolvedPath: string): void {
    const resolvedBase = path.resolve(this.pluginDir) + path.sep;
    if (!resolvedPath.startsWith(resolvedBase)) {
      throw new BadRequestException('Plugin path escapes the plugin directory');
    }
  }

  async onModuleInit() {
    try {
      await this.scanPlugins();
    } catch (err) {
      this.logger.error(`Plugin scan failed: ${(err as Error).message}`);
    }
    // Before checkRebootFlag, which deletes the reboot flag
    await this.closeInterruptedRuns(true);
    // Runs cut off moments before this start are only safe to close later
    setTimeout(() => this.closeInterruptedRuns(), RECHECK_MS).unref();
    // Fire and forget — don't block startup; network may not be ready yet
    this.checkRebootFlag().catch(err =>
      this.logger.error(`Reboot flag check failed: ${(err as Error).message}`),
    );
  }

  private async closeInterruptedRuns(atStartup = false) {
    try {
      const affected = atStartup ? await this.closeHostControlRuns() : [];
      affected.push(...await this.closeRuns(NOT_LIVE, {}, {
        status: 'failed',
        error: 'Interrupted: the backend stopped before this run finished',
      }));
      if (atStartup) {
        const inError = await this.pluginRepo.find({ where: { status: 'error' } });
        affected.push(...inError.map(p => p.id));
      }
      for (const pluginId of new Set(affected)) {
        // By start time: a run closed here finished long after it was started
        const latest = await this.executionRepo.findOne({
          where: { pluginId, status: Not('running') },
          order: { startedAt: 'DESC' },
        });
        if (latest) await this.recordOutcome(pluginId, latest.status, latest.finishedAt);
      }
    } catch (err) {
      this.logger.error(`Closing interrupted runs failed: ${(err as Error).message}`);
    }
  }

  // A reboot or shutdown kills the backend, often before its own run is saved.
  private async closeHostControlRuns(): Promise<string[]> {
    const affected: string[] = [];
    for (const flag of HOST_FLAGS) {
      const flagPath = path.join(this.pluginDir, flag);
      if (!fs.existsSync(flagPath)) continue;
      const at = fs.readFileSync(flagPath, 'utf-8').trim();
      const plugin = await this.pluginRepo.findOne({ where: { slug: 'host-control' } });
      if (plugin && !isNaN(Date.parse(at))) {
        affected.push(...await this.closeRuns(
          `"pluginId" = :pluginId AND "startedAt" BETWEEN CAST(:at AS timestamptz) - interval '2 minutes' AND CAST(:at AS timestamptz)`,
          { pluginId: plugin.id, at },
          { status: 'success', output: 'The host went down as requested, before this run could be saved.' },
        ));
      }
      // checkRebootFlag still needs the reboot flag
      if (flag !== '.reboot-pending') fs.unlinkSync(flagPath);
    }
    return affected;
  }

  private async closeRuns(
    condition: string,
    params: Record<string, unknown>,
    result: Partial<Pick<PluginExecution, 'status' | 'output' | 'error'>>,
  ): Promise<string[]> {
    const { raw } = await this.executionRepo.createQueryBuilder()
      .update()
      .set({ ...result, finishedAt: new Date() })
      .where(`status = 'running' AND ${condition}`, params)
      .returning('"pluginId"')
      .execute();
    const rows = raw as { pluginId: string }[];
    if (rows.length) this.logger.warn(`Closed ${rows.length} interrupted run(s) as ${result.status}`);
    return rows.map(r => r.pluginId);
  }

  // A plugin's status follows its latest finished run. Success only clears an
  // error, so a plugin that was switched off stays off.
  private async recordOutcome(id: string, status: ExecutionStatus, finishedAt: Date) {
    if (status === 'failed') {
      await this.pluginRepo.update(id, { lastRunAt: finishedAt, lastRunStatus: status, status: 'error' });
      return;
    }
    await this.pluginRepo.update(id, { lastRunAt: finishedAt, lastRunStatus: status });
    await this.pluginRepo.update({ id, status: 'error' }, { status: 'active' });
  }

  private async checkRebootFlag() {
    const flagPath = path.join(this.pluginDir, '.reboot-pending');
    if (!fs.existsSync(flagPath)) return;

    // Retry sending for up to ~60 s to handle slow network after reboot.
    // Flag is deleted only after a successful send so a crash-loop can retry.
    const RETRIES = 4;
    const DELAY_MS = 12_000;
    for (let attempt = 0; attempt < RETRIES; attempt++) {
      if (attempt > 0) {
        await new Promise(r => setTimeout(r, DELAY_MS));
      }
      try {
        await this.notifications.send('✅ <b>AutoHub is back online</b> — host finished rebooting.');
        fs.unlinkSync(flagPath);
        return;
      } catch (err) {
        this.logger.warn(
          `Reboot notification attempt ${attempt + 1}/${RETRIES} failed: ${(err as Error).message}`,
        );
      }
    }
    this.logger.error('All reboot notification attempts failed; flag retained for next restart.');
  }

  async scanPlugins() {
    if (!fs.existsSync(this.pluginDir)) return;
    const entries = fs.readdirSync(this.pluginDir, { withFileTypes: true })
      .filter(d => d.isDirectory());

    const activeSlugs = new Set<string>();
    for (const entry of entries) {
      const manifestPath = path.join(this.pluginDir, entry.name, 'manifest.json');
      if (!fs.existsSync(manifestPath)) continue;
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        await this.upsertFromManifest(manifest);
        activeSlugs.add(manifest.slug as string);
      } catch (err) {
        this.logger.error(`Failed to load ${entry.name}: ${err.message}`);
      }
    }

    // Remove DB records for plugins no longer present on disk
    const allPlugins = await this.pluginRepo.find();
    for (const plugin of allPlugins) {
      if (!activeSlugs.has(plugin.slug)) {
        await this.pluginRepo.delete(plugin.id);
        this.logger.log(`Removed stale plugin from DB: ${plugin.slug}`);
      }
    }
  }

  private async upsertFromManifest(manifest: Record<string, unknown>) {
    const slug = manifest.slug as string;
    const entryFile = (manifest.entryFile as string) ?? 'index.js';
    if (entryFile.includes('..') || path.isAbsolute(entryFile)) {
      throw new BadRequestException(`Invalid entryFile "${entryFile}": must be a relative path within the plugin directory`);
    }
    const existing = await this.pluginRepo.findOne({ where: { slug } });
    const fields = {
      name: manifest.name as string,
      description: (manifest.description as string) ?? '',
      icon: (manifest.icon as string) ?? '⚙️',
      category: (manifest.category as string) ?? 'utility',
      version: (manifest.version as string) ?? '1.0.0',
      entryFile,
      configSchema: (manifest.configSchema as any[]) ?? [],
      actions: (manifest.actions as any[]) ?? [],
      requiresPassword: (manifest.requiresPassword as boolean) ?? false,
    };
    if (existing) {
      await this.pluginRepo.update(existing.id, fields);
    } else {
      await this.pluginRepo.save({ slug, ...fields, status: 'inactive', config: {} });
    }
  }

  async findAll(): Promise<Plugin[]> {
    return this.pluginRepo.find({ order: { createdAt: 'ASC' } });
  }

  async findOne(id: string): Promise<Plugin> {
    const plugin = await this.pluginRepo.findOne({ where: { id } });
    if (!plugin) throw new NotFoundException(`Plugin ${id} not found`);
    return plugin;
  }

  async updateConfig(id: string, config: Record<string, unknown>): Promise<Plugin> {
    const plugin = await this.findOne(id);
    await this.pluginRepo.update(id, { config });
    return { ...plugin, config };
  }

  async toggle(id: string): Promise<Plugin> {
    const plugin = await this.findOne(id);
    const newStatus = plugin.status === 'active' ? 'inactive' : 'active';
    await this.pluginRepo.update(id, { status: newStatus });
    return { ...plugin, status: newStatus };
  }

  async run(
    id: string,
    triggeredBy: 'manual' | 'scheduled' = 'manual',
    action?: string,
  ): Promise<PluginExecution> {
    const plugin = await this.findOne(id);
    const resolvedPath = path.resolve(this.pluginDir, plugin.slug, plugin.entryFile);
    this.assertPathWithinPluginDir(resolvedPath);
    let realPath: string;
    try {
      realPath = fs.realpathSync(resolvedPath);
    } catch {
      throw new BadRequestException('Plugin entry file does not exist or cannot be resolved');
    }
    this.assertPathWithinPluginDir(realPath);

    const execution = await this.executionRepo.save({
      pluginId: id,
      status: 'running',
      triggeredBy,
    });

    const startTime = Date.now();
    const logs: string[] = [];
    const log = (msg: string) => logs.push(`[${new Date().toISOString()}] ${msg}`);

    try {
      delete require.cache[require.resolve(realPath)];
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pluginModule = require(realPath);
      const fn = pluginModule.default ?? pluginModule;

      const notify = (msg: string) => this.notifications.send(msg);
      let timeoutHandle: ReturnType<typeof setTimeout>;
      await Promise.race([
        fn({ config: plugin.config, log, action, notify }),
        new Promise<void>((_, reject) => {
          timeoutHandle = setTimeout(() => reject(new Error('Plugin timeout (60s)')), 60_000);
        }),
      ]).finally(() => clearTimeout(timeoutHandle!));

      const durationMs = Date.now() - startTime;
      const output = logs.join('\n');
      await this.executionRepo.update(execution.id, {
        status: 'success', output, durationMs, finishedAt: new Date(),
      });
      await this.recordOutcome(id, 'success', new Date());
      const MAX = 3500;
      const truncated = output.length > MAX ? output.slice(0, MAX) + '\n…(truncated)' : output;
      const telegramMsg = output.trim()
        ? `✅ <b>${plugin.name}</b> ran successfully (${durationMs}ms)\n\n<pre>${truncated}</pre>`
        : `✅ <b>${plugin.name}</b> ran successfully (${durationMs}ms)`;
      await this.notifications.send(telegramMsg);
      return { ...execution, status: 'success', output, durationMs } as PluginExecution;
    } catch (err) {
      const durationMs = Date.now() - startTime;
      const output = logs.join('\n');
      await this.executionRepo.update(execution.id, {
        status: 'failed', output, error: err.message, durationMs, finishedAt: new Date(),
      });
      await this.recordOutcome(id, 'failed', new Date());
      await this.notifications.send(
        `❌ <b>${plugin.name}</b> failed: ${err.message}`,
      );
      return { ...execution, status: 'failed', error: err.message, durationMs } as PluginExecution;
    }
  }

  async getExecutions(id: string): Promise<PluginExecution[]> {
    return this.executionRepo.find({
      where: { pluginId: id },
      order: { startedAt: 'DESC' },
      take: 50,
    });
  }

  async getAllExecutions(filters: {
    pluginId?: string;
    from?: string;
    to?: string;
  }): Promise<PluginExecution[]> {
    const qb = this.executionRepo.createQueryBuilder('e')
      .leftJoinAndSelect('e.plugin', 'plugin')
      .orderBy('e.startedAt', 'DESC')
      .take(100);

    if (filters.pluginId) {
      qb.andWhere('e.pluginId = :pluginId', { pluginId: filters.pluginId });
    }
    if (filters.from) {
      qb.andWhere('e.startedAt >= :from', { from: new Date(filters.from) });
    }
    if (filters.to) {
      qb.andWhere('e.startedAt <= :to', { to: new Date(filters.to) });
    }

    return qb.getMany();
  }

  async registerFromManifest(slug: string): Promise<Plugin> {
    if (!/^[a-zA-Z0-9_-]+$/.test(slug)) {
      throw new BadRequestException(`Invalid plugin slug "${slug}": only alphanumeric, hyphens and underscores allowed`);
    }
    const manifestPath = path.join(this.pluginDir, slug, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new NotFoundException(`manifest.json not found for plugin: ${slug}`);
    }
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    if (!/^[a-zA-Z0-9_-]+$/.test(manifest.slug)) {
      throw new BadRequestException(`Invalid manifest slug "${manifest.slug}": only alphanumeric, hyphens and underscores allowed`);
    }
    await this.upsertFromManifest(manifest);
    const plugin = await this.pluginRepo.findOne({ where: { slug: manifest.slug } });
    if (!plugin) throw new NotFoundException(`Plugin not found after registering: ${manifest.slug}`);
    return plugin;
  }
}
