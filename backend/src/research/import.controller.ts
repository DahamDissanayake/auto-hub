import { Controller, Post, UseFilters } from '@nestjs/common';
import { PgErrorFilter } from './pg-error.filter';
import { ImportService } from './import.service';

@UseFilters(PgErrorFilter)
@Controller('research/import')
export class ImportController {
  constructor(private readonly importer: ImportService) {}

  @Post('reflex-vla') reflexVla() { return this.importer.importReflexVla(); }
}
