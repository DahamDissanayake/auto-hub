import { Controller, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { IrKeyGuard } from './ir-key.guard';
import { IrService } from './ir.service';

/** For iPhone Shortcuts: no login, but needs the X-IR-Key header. Pressing a button is all it can do. */
@Public()
@UseGuards(IrKeyGuard)
@Controller('public/ir')
export class IrPublicController {
  constructor(private readonly ir: IrService) {}

  @Post('buttons/:id/press') @HttpCode(200)
  press(@Param('id', ParseUUIDPipe) id: string) { return this.ir.press(id); }
}
