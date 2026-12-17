import { Controller, Post } from '@nestjs/common';
import { ImportService } from './import.service';

@Controller('research/import')
export class ImportController {
  constructor(private readonly importer: ImportService) {}

  @Post('reflex-vla') reflexVla() { return this.importer.importReflexVla(); }
}
