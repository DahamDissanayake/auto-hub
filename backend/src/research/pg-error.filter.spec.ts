import 'reflect-metadata';
import { ParseUUIDPipe } from '@nestjs/common';
import { PARAMTYPES_METADATA, ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { mapPgError } from './pg-error.filter';
import { ContentController, TaskDto } from './content.controller';
import { ResearchController } from './research.controller';
import { ThreadController } from './thread.controller';

describe('mapPgError', () => {
  it.each([
    [{ code: '22P02' }, 400], [{ driverError: { code: '22P02' } }, 400],
    [{ code: '23503' }, 404], [{ driverError: { code: '23503' } }, 404],
    [{ code: '23505' }, 409], [{ driverError: { code: '23505' } }, 409],
  ])('%j -> %i', (e, status) => expect(mapPgError(e)?.getStatus()).toBe(status));
  it('messages', () => {
    expect(mapPgError({ code: '23503' })?.message).toBe('Referenced record not found');
    expect(mapPgError({ code: '23505' })?.message).toBe('Already exists');
  });
  it('leaves other errors alone', () => {
    expect(mapPgError({ code: '42P01' })).toBeNull();
    expect(mapPgError(new Error('x'))).toBeNull();
    expect(mapPgError(undefined)).toBeNull();
  });
});

describe('ParseUUIDPipe on id params', () => {
  const pipes = (C: any, m: string) =>
    Object.values<any>(Reflect.getMetadata(ROUTE_ARGS_METADATA, C, m) ?? {})
      .filter((a) => a.data === 'id' || a.data === 'rid' || a.data === 'did').flatMap((a) => a.pipes);
  const cases: [any, string[]][] = [
    [ContentController, ['createPhase', 'updateTask', 'removeGate', 'done', 'choice']],
    [ResearchController, ['get', 'update', 'remove', 'addResource', 'removeResource', 'removeDomain']],
    [ThreadController, ['list', 'add', 'addImages', 'edit', 'hide', 'remove', 'image']],
  ];
  it.each(cases.flatMap(([C, ms]) => ms.map((m) => [C.name, C, m] as const)))('%s.%s', async (_n, C, m) => {
    const ps = pipes(C, m);
    expect(ps.length).toBeGreaterThan(0);
    for (const p of ps) {
      const pipe = typeof p === 'function' ? new p() : p;
      expect(pipe).toBeInstanceOf(ParseUUIDPipe);
      await expect(pipe.transform('nope', { type: 'param' })).rejects.toMatchObject({ status: 400 });
      const ok = '123e4567-e89b-42d3-a456-426614174000';
      await expect(pipe.transform(ok, { type: 'param' })).resolves.toBe(ok);
    }
  });
});

describe('TaskDto ranges', () => {
  const errs = async (o: any) => (await validate(plainToInstance(TaskDto, { code: 'a', title: 't', ...o }))).map((e) => e.property);
  it('rejects bad values', async () => {
    expect(await errs({ weekStart: 0 })).toContain('weekStart');
    expect(await errs({ weekEnd: 0 })).toContain('weekEnd');
    expect(await errs({ effortDays: -1 })).toContain('effortDays');
    expect(await errs({ phaseId: 'x' })).toContain('phaseId');
  });
  it('accepts good values', async () => {
    expect(await errs({ weekStart: 1, weekEnd: 2, effortDays: 0, phaseId: '123e4567-e89b-42d3-a456-426614174000' })).toEqual([]);
  });
});
