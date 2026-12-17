import {
  Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Res, UploadedFiles, UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { IsBoolean, IsString } from 'class-validator';
import { memoryStorage } from 'multer';
import { ThreadService } from './thread.service';
import { ImageStorageService, MAX_IMAGE_BYTES, UploadFile } from './image-storage.service';

export class EditEntryDto { @IsString() body: string; }
export class HideEntryDto { @IsBoolean() hidden: boolean; }

const upload = () => FilesInterceptor('images', 10, {
  storage: memoryStorage(), limits: { fileSize: MAX_IMAGE_BYTES },
});

@Controller('research')
export class ThreadController {
  constructor(
    private readonly threads: ThreadService,
    private readonly storage: ImageStorageService,
  ) {}

  @Get('tasks/:id/thread') list(@Param('id') id: string) { return this.threads.list(id, true); }

  @Post('tasks/:id/thread') @UseInterceptors(upload())
  add(@Param('id') id: string, @Body('body') body: string, @UploadedFiles() files: UploadFile[]) {
    return this.threads.add(id, body ?? '', files ?? []);
  }

  @Post('entries/:id/images') @UseInterceptors(upload())
  addImages(@Param('id') id: string, @UploadedFiles() files: UploadFile[]) {
    return this.threads.addImages(id, files ?? []);
  }

  @Patch('entries/:id') edit(@Param('id') id: string, @Body() b: EditEntryDto) { return this.threads.edit(id, b.body); }
  @Post('entries/:id/hide') hide(@Param('id') id: string, @Body() b: HideEntryDto) { return this.threads.setHidden(id, b.hidden); }
  @Delete('entries/:id') @HttpCode(204) remove(@Param('id') id: string) { return this.threads.remove(id); }

  @Get('images/:id')
  async image(@Param('id') id: string, @Res() res: any) {
    const row = await this.threads.imageFile(id);
    const { stream } = await this.storage.read(row.fileName);
    const mime = row.mimeType;
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'private');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    stream.on('error', () => {
      if (!res.headersSent) { res.statusCode = 404; res.end(); } else res.destroy();
    });
    stream.pipe(res);
  }
}
