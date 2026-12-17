import { Body, Controller, Delete, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, UseFilters } from '@nestjs/common';
import { PgErrorFilter } from './pg-error.filter';
import { IsArray, IsBoolean, IsDateString, IsInt, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength, ValidateIf } from 'class-validator';
import { ContentService } from './content.service';

export class PhaseDto {
  @IsString() @MinLength(1) name: string;
  @IsOptional() @IsInt() @Min(0) position?: number;
  @IsOptional() @IsString() week?: string | null;
  @IsOptional() @IsString() lede?: string;
  @IsOptional() @IsString() gateCode?: string | null;
  @IsOptional() @IsString() art?: string | null;
}
export class UpdatePhaseDto {
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsInt() @Min(0) position?: number;
  @IsOptional() @IsString() week?: string | null;
  @IsOptional() @IsString() lede?: string;
  @IsOptional() @IsString() gateCode?: string | null;
  @IsOptional() @IsString() art?: string | null;
}
export class TaskDto {
  @IsString() @MinLength(1) code: string;
  @IsString() @MinLength(1) title: string;
  @IsOptional() @IsUUID() phaseId?: string | null;
  @IsOptional() @IsString() workstream?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) dependsOn?: string[];
  @IsOptional() @IsInt() @Min(1) weekStart?: number | null;
  @IsOptional() @IsInt() @Min(1) weekEnd?: number | null;
  @IsOptional() @IsNumber() @Min(0) effortDays?: number | null;
  @IsOptional() @IsBoolean() critical?: boolean;
  @IsOptional() @IsBoolean() twoPerson?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) steps?: string[];
  @IsOptional() @IsString() tests?: string;
  @IsOptional() @IsString() doneWhen?: string;
  @IsOptional() @IsString() gateCode?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) decisionCodes?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) suiteCodes?: string[];
}
export class UpdateTaskDto {
  @IsOptional() @IsString() @MinLength(1) code?: string;
  @IsOptional() @IsString() @MinLength(1) title?: string;
  @IsOptional() @IsUUID() phaseId?: string | null;
  @IsOptional() @IsString() workstream?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) dependsOn?: string[];
  @IsOptional() @IsInt() @Min(1) weekStart?: number | null;
  @IsOptional() @IsInt() @Min(1) weekEnd?: number | null;
  @IsOptional() @IsNumber() @Min(0) effortDays?: number | null;
  @IsOptional() @IsBoolean() critical?: boolean;
  @IsOptional() @IsBoolean() twoPerson?: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) steps?: string[];
  @IsOptional() @IsString() tests?: string;
  @IsOptional() @IsString() doneWhen?: string;
  @IsOptional() @IsString() gateCode?: string | null;
  @IsOptional() @IsArray() @IsString({ each: true }) decisionCodes?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) suiteCodes?: string[];
}
export class GateDto {
  @IsString() @MinLength(1) code: string;
  @IsString() @MinLength(1) name: string;
  @IsOptional() @IsDateString() date?: string | null;
  @IsOptional() @IsString() passCriteria?: string;
  @IsOptional() @IsString() fallback?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) taskCodes?: string[];
}
export class UpdateGateDto {
  @IsOptional() @IsString() @MinLength(1) code?: string;
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsDateString() date?: string | null;
  @IsOptional() @IsString() passCriteria?: string;
  @IsOptional() @IsString() fallback?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) taskCodes?: string[];
}
export class DecisionDto {
  @IsString() @MinLength(1) code: string;
  @IsString() @MinLength(1) title: string;
  @IsOptional() @IsArray() @IsString({ each: true }) options?: string[];
  @IsOptional() @IsString() measure?: string;
  @IsOptional() @IsString() pickRule?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) taskCodes?: string[];
}
export class UpdateDecisionDto {
  @IsOptional() @IsString() @MinLength(1) code?: string;
  @IsOptional() @IsString() @MinLength(1) title?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) options?: string[];
  @IsOptional() @IsString() measure?: string;
  @IsOptional() @IsString() pickRule?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) taskCodes?: string[];
}
export class SuiteDto {
  @IsString() @MinLength(1) code: string;
  @IsString() @MinLength(1) title: string;
  @IsOptional() @IsString() covers?: string;
  @IsOptional() @IsString() measured?: string;
  @IsOptional() @IsString() passLine?: string;
  @IsOptional() @IsString() runs?: string;
}
export class UpdateSuiteDto {
  @IsOptional() @IsString() @MinLength(1) code?: string;
  @IsOptional() @IsString() @MinLength(1) title?: string;
  @IsOptional() @IsString() covers?: string;
  @IsOptional() @IsString() measured?: string;
  @IsOptional() @IsString() passLine?: string;
  @IsOptional() @IsString() runs?: string;
}
export class DoneDto { @IsBoolean() done: boolean; }
export class ChoiceDto {
  @ValidateIf((o) => o.chosen !== null) @IsString() chosen: string | null;
  @IsOptional() @IsString() notes?: string;
}

@UseFilters(PgErrorFilter)
@Controller('research')
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Post('projects/:id/phases') createPhase(@Param('id', ParseUUIDPipe) id: string, @Body() b: PhaseDto) { return this.content.create('phase', id, b); }
  @Post('projects/:id/tasks') createTask(@Param('id', ParseUUIDPipe) id: string, @Body() b: TaskDto) { return this.content.create('task', id, b); }
  @Post('projects/:id/gates') createGate(@Param('id', ParseUUIDPipe) id: string, @Body() b: GateDto) { return this.content.create('gate', id, b); }
  @Post('projects/:id/decisions') createDecision(@Param('id', ParseUUIDPipe) id: string, @Body() b: DecisionDto) { return this.content.create('decision', id, b); }
  @Post('projects/:id/suites') createSuite(@Param('id', ParseUUIDPipe) id: string, @Body() b: SuiteDto) { return this.content.create('suite', id, b); }

  @Patch('phases/:id') updatePhase(@Param('id', ParseUUIDPipe) id: string, @Body() b: UpdatePhaseDto) { return this.content.update('phase', id, b); }
  @Patch('tasks/:id') updateTask(@Param('id', ParseUUIDPipe) id: string, @Body() b: UpdateTaskDto) { return this.content.update('task', id, b); }
  @Patch('gates/:id') updateGate(@Param('id', ParseUUIDPipe) id: string, @Body() b: UpdateGateDto) { return this.content.update('gate', id, b); }
  @Patch('decisions/:id') updateDecision(@Param('id', ParseUUIDPipe) id: string, @Body() b: UpdateDecisionDto) { return this.content.update('decision', id, b); }
  @Patch('suites/:id') updateSuite(@Param('id', ParseUUIDPipe) id: string, @Body() b: UpdateSuiteDto) { return this.content.update('suite', id, b); }

  @Delete('phases/:id') @HttpCode(204) removePhase(@Param('id', ParseUUIDPipe) id: string) { return this.content.remove('phase', id); }
  @Delete('tasks/:id') @HttpCode(204) removeTask(@Param('id', ParseUUIDPipe) id: string) { return this.content.remove('task', id); }
  @Delete('gates/:id') @HttpCode(204) removeGate(@Param('id', ParseUUIDPipe) id: string) { return this.content.remove('gate', id); }
  @Delete('decisions/:id') @HttpCode(204) removeDecision(@Param('id', ParseUUIDPipe) id: string) { return this.content.remove('decision', id); }
  @Delete('suites/:id') @HttpCode(204) removeSuite(@Param('id', ParseUUIDPipe) id: string) { return this.content.remove('suite', id); }

  @Post('tasks/:id/done') done(@Param('id', ParseUUIDPipe) id: string, @Body() b: DoneDto) { return this.content.setTaskDone(id, b.done); }
  @Put('decisions/:id/choice') choice(@Param('id', ParseUUIDPipe) id: string, @Body() b: ChoiceDto) { return this.content.setDecisionChoice(id, b.chosen, b.notes ?? ''); }
}
