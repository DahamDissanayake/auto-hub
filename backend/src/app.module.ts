import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { RealIpThrottlerGuard } from './auth/guards/real-ip-throttler.guard';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { PluginsModule } from './plugins/plugins.module';
import { SchedulerModule } from './scheduler/scheduler.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { N8nModule } from './n8n/n8n.module';
import { NotificationsModule } from './notifications/notifications.module';
import { TerminalModule } from './terminal/terminal.module';
import { SettingsModule } from './settings/settings.module';
import { DockerModule } from './docker/docker.module';
import { IrModule } from './ir/ir.module';
import { IrRemote } from './ir/entities/ir-remote.entity';
import { IrButton } from './ir/entities/ir-button.entity';
import { IrAccessKey } from './ir/entities/ir-access-key.entity';
import { ResearchModule } from './research/research.module';
import { ResearchProject } from './research/entities/project.entity';
import { ResearchPhase } from './research/entities/phase.entity';
import { ResearchTask } from './research/entities/task.entity';
import { ResearchGate } from './research/entities/gate.entity';
import { ResearchDecision } from './research/entities/decision.entity';
import { ResearchSuite } from './research/entities/suite.entity';
import { ThreadEntry } from './research/entities/thread-entry.entity';
import { EntryImage } from './research/entities/entry-image.entity';
import { ResearchResource } from './research/entities/resource.entity';
import { ResearchDomain } from './research/entities/domain.entity';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { Plugin } from './plugins/entities/plugin.entity';
import { PluginExecution } from './plugins/entities/plugin-execution.entity';
import { ScheduledJob } from './scheduler/entities/scheduled-job.entity';
import { AppSetting } from './settings/entities/app-setting.entity';
import { Device } from './auth/entities/device.entity';
import { LoginEvent } from './auth/entities/login-event.entity';
import { AddDevicesAndLoginEvents1750600000000 } from './migrations/1750600000000-AddDevicesAndLoginEvents';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{
      ttl: 60_000,
      limit: 300,
    }]),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get('DATABASE_URL'),
        entities: [Plugin, PluginExecution, ScheduledJob, AppSetting, Device, LoginEvent, IrRemote, IrButton, IrAccessKey,
          ResearchProject, ResearchPhase, ResearchTask, ResearchGate, ResearchDecision,
          ResearchSuite, ThreadEntry, EntryImage, ResearchResource, ResearchDomain],
        migrations: [AddDevicesAndLoginEvents1750600000000],
        migrationsRun: true,
        synchronize: false,
      }),
      inject: [ConfigService],
    }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        connection: { url: config.get<string>('REDIS_URL') ?? 'redis://localhost:6379' },
      }),
      inject: [ConfigService],
    }),
    HealthModule,
    AuthModule,
    PluginsModule,
    SchedulerModule,
    DashboardModule,
    N8nModule,
    NotificationsModule,
    TerminalModule,
    SettingsModule,
    DockerModule,
    IrModule,
    ResearchModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RealIpThrottlerGuard },
  ],
})
export class AppModule {}
