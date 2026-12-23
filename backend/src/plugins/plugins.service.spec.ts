import { Test, TestingModule } from '@nestjs/testing';
import { PluginsService } from './plugins.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Plugin } from './entities/plugin.entity';
import { PluginExecution } from './entities/plugin-execution.entity';
import { ConfigService } from '@nestjs/config';
import { NotificationsService } from '../notifications/notifications.service';
import { NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

describe('PluginsService', () => {
  let service: PluginsService;

  const mockPluginRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
  };
  const mockExecutionRepo = {
    save: jest.fn(),
    update: jest.fn(),
    find: jest.fn(),
  };
  const mockNotifications = { send: jest.fn().mockResolvedValue(undefined) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PluginsService,
        { provide: getRepositoryToken(Plugin), useValue: mockPluginRepo },
        { provide: getRepositoryToken(PluginExecution), useValue: mockExecutionRepo },
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('/tmp/test-plugins') },
        },
        { provide: NotificationsService, useValue: mockNotifications },
      ],
    }).compile();
    service = module.get<PluginsService>(PluginsService);
    jest.clearAllMocks();
  });

  it('findAll returns plugins ordered by createdAt', async () => {
    const plugins = [{ id: '1' }, { id: '2' }];
    mockPluginRepo.find.mockResolvedValueOnce(plugins);
    const result = await service.findAll();
    expect(result).toEqual(plugins);
    expect(mockPluginRepo.find).toHaveBeenCalledWith({ order: { createdAt: 'ASC' } });
  });

  it('findOne throws NotFoundException when plugin does not exist', async () => {
    mockPluginRepo.findOne.mockResolvedValueOnce(null);
    await expect(service.findOne('missing-id')).rejects.toThrow(NotFoundException);
  });

  it('toggle changes status from active to inactive', async () => {
    const plugin = { id: '1', status: 'active', name: 'Test Plugin' };
    mockPluginRepo.findOne.mockResolvedValueOnce(plugin);
    mockPluginRepo.update.mockResolvedValueOnce({});
    const result = await service.toggle('1');
    expect(result.status).toBe('inactive');
    expect(mockPluginRepo.update).toHaveBeenCalledWith('1', { status: 'inactive' });
  });

  it('toggle changes status from inactive to active', async () => {
    const plugin = { id: '1', status: 'inactive', name: 'Test Plugin' };
    mockPluginRepo.findOne.mockResolvedValueOnce(plugin);
    mockPluginRepo.update.mockResolvedValueOnce({});
    const result = await service.toggle('1');
    expect(result.status).toBe('active');
  });

  it('updateConfig persists new config', async () => {
    const plugin = { id: '1', status: 'active', config: {} };
    mockPluginRepo.findOne.mockResolvedValueOnce(plugin);
    mockPluginRepo.update.mockResolvedValueOnce({});
    const result = await service.updateConfig('1', { apiKey: 'abc123' });
    expect(result.config).toEqual({ apiKey: 'abc123' });
    expect(mockPluginRepo.update).toHaveBeenCalledWith('1', { config: { apiKey: 'abc123' } });
  });

  describe('upsertFromManifest', () => {
    afterEach(() => jest.clearAllMocks());

    it('persists actions and requiresPassword from manifest when plugin is new', async () => {
      mockPluginRepo.findOne.mockResolvedValueOnce(null);
      mockPluginRepo.save.mockResolvedValueOnce({});

      const manifest = {
        slug: 'host-control',
        name: 'Host Control',
        entryFile: 'index.js',
        actions: [{ key: 'reboot', label: 'Reboot', danger: true }],
        requiresPassword: true,
      };

      // Access private method via bracket notation for testing
      await (service as any).upsertFromManifest(manifest);

      expect(mockPluginRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          actions: [{ key: 'reboot', label: 'Reboot', danger: true }],
          requiresPassword: true,
        }),
      );
    });

    it('persists actions and requiresPassword when updating existing plugin', async () => {
      const existing = { id: 'abc', slug: 'host-control' };
      mockPluginRepo.findOne.mockResolvedValueOnce(existing);
      mockPluginRepo.update.mockResolvedValueOnce({});

      const manifest = {
        slug: 'host-control',
        name: 'Host Control',
        entryFile: 'index.js',
        actions: [{ key: 'shutdown', label: 'Shutdown', danger: true }],
        requiresPassword: true,
      };

      await (service as any).upsertFromManifest(manifest);

      expect(mockPluginRepo.update).toHaveBeenCalledWith(
        'abc',
        expect.objectContaining({
          actions: [{ key: 'shutdown', label: 'Shutdown', danger: true }],
          requiresPassword: true,
        }),
      );
    });

    it('defaults actions to [] and requiresPassword to false when not in manifest', async () => {
      mockPluginRepo.findOne.mockResolvedValueOnce(null);
      mockPluginRepo.save.mockResolvedValueOnce({});

      await (service as any).upsertFromManifest({
        slug: 'simple-plugin',
        name: 'Simple',
        entryFile: 'index.js',
      });

      expect(mockPluginRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ actions: [], requiresPassword: false }),
      );
    });
  });

  describe('run', () => {
    afterEach(() => jest.clearAllMocks());

    it('passes action to plugin function context', async () => {
      const plugin = {
        id: '1', slug: 'host-control', entryFile: 'index.js',
        status: 'active', config: {}, requiresPassword: false,
      };
      mockPluginRepo.findOne.mockResolvedValue(plugin);
      mockExecutionRepo.save.mockResolvedValue({ id: 'exec-1', status: 'running' });
      mockExecutionRepo.update.mockResolvedValue({});
      mockPluginRepo.update.mockResolvedValue({});

      const mockFn = jest.fn().mockResolvedValue(undefined);
      // Point the service at a temp plugin dir with a real file
      const tmpDir = require('os').tmpdir();
      const pluginDir = require('path').join(tmpDir, 'test-plugins-action', 'host-control');
      require('fs').mkdirSync(pluginDir, { recursive: true });
      require('fs').writeFileSync(
        require('path').join(pluginDir, 'index.js'),
        `module.exports = async function(ctx) { global.__testCtx = ctx; }`,
      );

      const tmpService = new (require('./plugins.service').PluginsService)(
        mockPluginRepo,
        mockExecutionRepo,
        { get: () => require('path').join(tmpDir, 'test-plugins-action') },
        mockNotifications,
      );

      await tmpService.run('1', 'manual', 'reboot');
      expect((global as any).__testCtx?.action).toBe('reboot');
      delete (global as any).__testCtx;
    });
  });

  describe('plugin status', () => {
    let pluginDir: string;

    beforeEach(() => {
      pluginDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-status-'));
      fs.mkdirSync(path.join(pluginDir, 'ping'));
      mockPluginRepo.findOne.mockResolvedValue({
        id: '1', slug: 'ping', name: 'Ping', entryFile: 'index.js', status: 'error', config: {},
      });
      mockExecutionRepo.save.mockResolvedValue({ id: 'exec-1', status: 'running' });
    });
    afterEach(() => fs.rmSync(pluginDir, { recursive: true, force: true }));

    const run = (body: string) => {
      fs.writeFileSync(path.join(pluginDir, 'ping', 'index.js'), `module.exports = async () => { ${body} }`);
      return new PluginsService(
        mockPluginRepo as any, mockExecutionRepo as any,
        { get: () => pluginDir } as any, mockNotifications as any,
      ).run('1');
    };

    it('clears an earlier error after a successful run, and only an error', async () => {
      await run('');
      expect(mockPluginRepo.update).toHaveBeenCalledWith('1', {
        lastRunAt: expect.any(Date), lastRunStatus: 'success',
      });
      expect(mockPluginRepo.update).toHaveBeenCalledWith({ id: '1', status: 'error' }, { status: 'active' });
    });

    it('is error after a failed run', async () => {
      await run('throw new Error("boom")');
      expect(mockPluginRepo.update).toHaveBeenCalledTimes(1);
      expect(mockPluginRepo.update).toHaveBeenCalledWith('1', {
        lastRunAt: expect.any(Date), lastRunStatus: 'failed', status: 'error',
      });
    });
  });

  describe('startup', () => {
    let pluginDir: string;
    let started: PluginsService;
    // Each entry is one bulk update of "running" rows: what it set, on which condition.
    let closed: { set: any; where: string; params: any }[];
    let returned: { pluginId: string }[][];
    let errorPlugins: { id: string }[];
    const executionRepo = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(() => {
        const call: any = {};
        const qb: any = {
          update: () => qb,
          set: (set: any) => { call.set = set; return qb; },
          where: (where: string, params: any) => { Object.assign(call, { where, params }); return qb; },
          returning: () => qb,
          execute: async () => { closed.push(call); return { raw: returned.shift() ?? [] }; },
        };
        return qb;
      }),
    };

    beforeEach(() => {
      jest.useFakeTimers();
      pluginDir = fs.mkdtempSync(path.join(os.tmpdir(), 'plugin-startup-'));
      closed = [];
      returned = [];
      errorPlugins = [];
      mockPluginRepo.find.mockImplementation(async (opts?: any) => (opts?.where ? errorPlugins : []));
      mockPluginRepo.findOne.mockResolvedValue({ id: 'host', slug: 'host-control' });
      executionRepo.findOne.mockReset().mockResolvedValue(null);
      started = new PluginsService(
        mockPluginRepo as any, executionRepo as any,
        { get: () => pluginDir } as any, mockNotifications as any,
      );
    });
    afterEach(() => {
      jest.useRealTimers();
      mockPluginRepo.find.mockReset();
      fs.rmSync(pluginDir, { recursive: true, force: true });
    });

    it('marks runs left running as failed with a reason, sparing any that may still be live', async () => {
      returned = [[{ pluginId: 'host' }]];
      executionRepo.findOne.mockResolvedValue({ status: 'failed', finishedAt: new Date(5) });
      await started.onModuleInit();
      expect(closed).toHaveLength(1);
      expect(closed[0].set).toEqual({
        status: 'failed', error: expect.stringContaining('Interrupted'), finishedAt: expect.any(Date),
      });
      expect(closed[0].where).toContain("status = 'running'");
      expect(closed[0].where).toContain(`"startedAt" < now() - interval '2 minutes'`);
      expect(mockPluginRepo.update).toHaveBeenCalledWith('host', {
        lastRunAt: new Date(5), lastRunStatus: 'failed', status: 'error',
      });
    });

    it('looks once more later, for runs that were too recent at startup', async () => {
      await started.onModuleInit();
      await jest.advanceTimersByTimeAsync(3 * 60_000);
      expect(closed).toHaveLength(2);
      await jest.advanceTimersByTimeAsync(60 * 60_000);
      expect(closed).toHaveLength(2);
    });

    it('an old stuck run does not put a plugin in error when a later run succeeded', async () => {
      returned = [[{ pluginId: 'host' }]];
      errorPlugins = [{ id: 'host' }, { id: 'ping' }];
      executionRepo.findOne.mockResolvedValue({ status: 'success', finishedAt: new Date(7) });
      await started.onModuleInit();
      expect(executionRepo.findOne).toHaveBeenCalledTimes(2);
      expect(executionRepo.findOne.mock.calls[0][0].order).toEqual({ startedAt: 'DESC' });
      for (const id of ['host', 'ping']) {
        expect(mockPluginRepo.update).toHaveBeenCalledWith(id, { lastRunAt: new Date(7), lastRunStatus: 'success' });
        expect(mockPluginRepo.update).toHaveBeenCalledWith({ id, status: 'error' }, { status: 'active' });
      }
    });

    it.each(['.reboot-pending', '.shutdown-pending'])('records the host-control run behind %s as successful', async flag => {
      const at = '2026-12-23T10:00:00.000Z';
      fs.writeFileSync(path.join(pluginDir, flag), at);
      await started.onModuleInit();
      expect(closed).toHaveLength(2);
      expect(closed[0].set).toEqual({
        status: 'success', output: expect.any(String), finishedAt: expect.any(Date),
      });
      expect(closed[0].params).toEqual({ pluginId: 'host', at });
      expect(closed[1].set.status).toBe('failed');
      await jest.advanceTimersByTimeAsync(0);
      expect(fs.existsSync(path.join(pluginDir, flag))).toBe(false);
      expect(mockNotifications.send).toHaveBeenCalledTimes(flag === '.reboot-pending' ? 1 : 0);
    });

    it('ignores an unreadable flag', async () => {
      fs.writeFileSync(path.join(pluginDir, '.shutdown-pending'), 'garbage');
      await started.onModuleInit();
      expect(closed).toHaveLength(1);
    });
  });

  describe('host-control plugin', () => {
    it.each(['reboot', 'shutdown'])('leaves a flag before a %s', async action => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'host-control-'));
      const entry = path.join(dir, 'host-control', 'index.js');
      fs.mkdirSync(path.dirname(entry));
      fs.copyFileSync(path.join(__dirname, '../../plugins/host-control/index.js'), entry);
      // Never reach a real Docker socket from a test.
      const request = jest.spyOn(require('http'), 'request').mockImplementation(() => { throw new Error('no docker'); });
      await expect(require(entry)({ log: jest.fn(), notify: jest.fn(), action })).rejects.toThrow('no docker');
      const flag = fs.readFileSync(path.join(dir, `.${action}-pending`), 'utf-8');
      expect(new Date(flag).toISOString()).toBe(flag);
      request.mockRestore();
      fs.rmSync(dir, { recursive: true, force: true });
    });
  });
});
