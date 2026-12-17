import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, UseFilters } from '@nestjs/common';
import { PgErrorFilter } from './pg-error.filter';
import { IsDateString, IsIn, IsOptional, IsString, IsUrl, MinLength, ValidateIf } from 'class-validator';
import { ProjectsService } from './projects.service';

export class CreateProjectDto {
  @IsString() @MinLength(1) name: string;
  @IsOptional() @IsString() summary?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string | null;
  @IsOptional() @IsString() deadlineLabel?: string | null;
  @IsOptional() @IsDateString() deadlineDate?: string | null;
  @ValidateIf((o) => o.repoUrl != null && o.repoUrl !== '') @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) repoUrl?: string | null;
  @IsOptional() @IsIn(['public', 'hidden']) visibility?: 'public' | 'hidden';
}
export class UpdateProjectDto {
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsString() summary?: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string | null;
  @IsOptional() @IsString() deadlineLabel?: string | null;
  @IsOptional() @IsDateString() deadlineDate?: string | null;
  @ValidateIf((o) => o.repoUrl != null && o.repoUrl !== '') @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) repoUrl?: string | null;
  @IsOptional() @IsIn(['public', 'hidden']) visibility?: 'public' | 'hidden';
}
class ResourceDto {
  @IsString() @MinLength(1) label: string;
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }) url: string;
}
class DomainDto { @IsString() @MinLength(1) hostname: string; }

@UseFilters(PgErrorFilter)
@Controller('research/projects')
export class ResearchController {
  constructor(private readonly projects: ProjectsService) {}

  @Get() list() { return this.projects.list(); }
  @Post() create(@Body() b: CreateProjectDto) { return this.projects.create(b); }
  @Get(':id') get(@Param('id', ParseUUIDPipe) id: string) { return this.projects.get(id); }
  @Patch(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body() b: UpdateProjectDto) { return this.projects.update(id, b); }
  @Delete(':id') @HttpCode(204) remove(@Param('id', ParseUUIDPipe) id: string) { return this.projects.remove(id); }
  @Post(':id/resources') addResource(@Param('id', ParseUUIDPipe) id: string, @Body() b: ResourceDto) { return this.projects.addResource(id, { label: b.label, url: b.url }); }
  @Delete(':id/resources/:rid') @HttpCode(204) removeResource(@Param('id', ParseUUIDPipe) id: string, @Param('rid', ParseUUIDPipe) rid: string) { return this.projects.removeResource(id, rid); }
  @Post(':id/domains') addDomain(@Param('id', ParseUUIDPipe) id: string, @Body() b: DomainDto) { return this.projects.addDomain(id, b.hostname); }
  @Delete(':id/domains/:did') @HttpCode(204) removeDomain(@Param('id', ParseUUIDPipe) id: string, @Param('did', ParseUUIDPipe) did: string) { return this.projects.removeDomain(id, did); }
}
