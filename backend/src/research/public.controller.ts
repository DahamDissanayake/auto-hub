import { Controller, NotFoundException, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { SiteKeyGuard } from './site-key.guard';
import { PublicService } from './public.service';
import { ImageStorageService } from './image-storage.service';

@Public()
@SkipThrottle()
@UseGuards(SiteKeyGuard)
@Controller('public/research')
export class PublicController {
  constructor(private readonly svc: PublicService, private readonly storage: ImageStorageService) {}

  @Get('by-host') byHost(@Query('host') host: string) { return this.svc.byHost(host); }

  @Get('tasks/:id/thread') thread(@Param('id') id: string) { return this.svc.thread(id); }

  @Get('images/:id')
  async image(@Param('id') id: string, @Res() res: any) {
    const row = await this.svc.image(id);
    let stream: any;
    try { ({ stream } = await this.storage.read(row.fileName)); } catch { throw new NotFoundException(); }
    res.setHeader('Content-Type', row.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.setHeader('Vary', 'X-Research-Site-Key');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.on('close', () => stream.destroy());
    stream.on('error', () => {
      if (!res.headersSent) {
        res.removeHeader('Cache-Control'); res.removeHeader('Content-Type');
        res.statusCode = 404; res.end();
      } else res.destroy();
    });
    stream.pipe(res);
  }
}
