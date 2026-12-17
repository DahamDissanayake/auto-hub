import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'crypto';

@Injectable()
export class SiteKeyGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    const expected = process.env.RESEARCH_SITE_KEY;
    if (!expected) throw new UnauthorizedException();
    const raw = ctx.switchToHttp().getRequest().headers?.['x-research-site-key'];
    const got = Buffer.from(typeof raw === 'string' ? raw : '');
    const want = Buffer.from(expected);
    if (got.length !== want.length || !timingSafeEqual(got, want)) throw new UnauthorizedException();
    return true;
  }
}
