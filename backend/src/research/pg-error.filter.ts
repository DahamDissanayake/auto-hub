import { ArgumentsHost, BadRequestException, Catch, ConflictException, ExceptionFilter, HttpException, NotFoundException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

/** Maps Postgres errors that stem from bad client input to 4xx; everything else is left to Nest. */
export function mapPgError(e: any): HttpException | null {
  const code = e?.code ?? e?.driverError?.code;
  if (code === '22P02') return new BadRequestException('Invalid identifier');
  if (code === '23503') return new NotFoundException('Referenced record not found');
  if (code === '23505') return new ConflictException('Already exists');
  return null;
}

@Catch()
export class PgErrorFilter extends BaseExceptionFilter implements ExceptionFilter {
  catch(exception: any, host: ArgumentsHost) {
    super.catch(mapPgError(exception) ?? exception, host);
  }
}
