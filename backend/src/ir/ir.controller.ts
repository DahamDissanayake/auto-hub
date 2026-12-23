import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { IsArray, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { IrService } from './ir.service';
import { IrAccessService } from './ir-access.service';

class CreateRemoteDto { @IsString() name: string; }
class AddButtonDto {
  @IsString() label: string;
  @IsArray() @IsInt({ each: true }) timings: number[];
  @IsOptional() @IsInt() @Min(20000) @Max(60000) carrierHz?: number;
}
class SendDto { @IsOptional() @IsInt() @Min(1) @Max(20) repeat?: number; }

@Controller('ir')
export class IrController {
  constructor(private readonly ir: IrService, private readonly access: IrAccessService) {}

  @Get('remotes') remotes() { return this.ir.listRemotes(); }
  @Post('remotes') createRemote(@Body() b: CreateRemoteDto) { return this.ir.createRemote(b.name); }
  @Delete('remotes/:id') @HttpCode(204) deleteRemote(@Param('id') id: string) { return this.ir.deleteRemote(id); }
  @Post('learn') @HttpCode(200) learn() { return this.ir.learn(); }
  @Post('remotes/:id/buttons') addButton(@Param('id') id: string, @Body() b: AddButtonDto) { return this.ir.addButton(id, b); }
  @Delete('buttons/:id') @HttpCode(204) deleteButton(@Param('id') id: string) { return this.ir.deleteButton(id); }
  @Post('buttons/:id/send') @HttpCode(204) send(@Param('id') id: string, @Body() b: SendDto) { return this.ir.send(id, b.repeat ?? 1); }

  @Get('key') keyStatus() { return this.access.status(); }
  @Post('key') createKey() { return this.access.create(); }
  @Delete('key') @HttpCode(204) revokeKey() { return this.access.revoke(); }
}
