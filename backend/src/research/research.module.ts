import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectsService } from './projects.service';
import { ResearchController } from './research.controller';
import { ContentService } from './content.service';
import { ContentController } from './content.controller';
import { ImportService } from './import.service';
import { ImportController } from './import.controller';
import { ThreadService } from './thread.service';
import { ThreadController } from './thread.controller';
import { ImageStorageService } from './image-storage.service';
import { ResearchSchemaService } from './research-schema.service';
import { ResearchProject } from './entities/project.entity';
import { ResearchPhase } from './entities/phase.entity';
import { ResearchTask } from './entities/task.entity';
import { ResearchGate } from './entities/gate.entity';
import { ResearchDecision } from './entities/decision.entity';
import { ResearchSuite } from './entities/suite.entity';
import { ThreadEntry } from './entities/thread-entry.entity';
import { EntryImage } from './entities/entry-image.entity';
import { ResearchResource } from './entities/resource.entity';
import { ResearchDomain } from './entities/domain.entity';
import { PublicService } from './public.service';
import { PublicController } from './public.controller';

@Module({
  imports: [TypeOrmModule.forFeature([
    ResearchProject, ResearchPhase, ResearchTask, ResearchGate, ResearchDecision,
    ResearchSuite, ThreadEntry, EntryImage, ResearchResource, ResearchDomain,
  ])],
  controllers: [ResearchController, ContentController, ImportController, ThreadController, PublicController],
  providers: [ResearchSchemaService, ProjectsService, ContentService, ImportService, ThreadService, ImageStorageService, PublicService],
})
export class ResearchModule {}
