import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator';
import { PublicController } from './public.controller';
import { SiteKeyGuard } from './site-key.guard';
import { ContentController } from './content.controller';
import { ResearchController } from './research.controller';
import { ThreadController } from './thread.controller';

describe('research controller metadata', () => {
  it('PublicController is public, site-key gated and skips the throttler', () => {
    expect(Reflect.getMetadata(IS_PUBLIC_KEY, PublicController)).toBe(true);
    expect(Reflect.getMetadata('__guards__', PublicController)).toContain(SiteKeyGuard);
    expect(Reflect.getMetadata('THROTTLER:SKIPdefault', PublicController)).toBe(true);
  });
  it('no other research controller is public', () => {
    for (const c of [ContentController, ResearchController, ThreadController]) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, c)).toBeUndefined();
      for (const k of Object.getOwnPropertyNames(c.prototype)) {
        if (k === 'constructor') continue;
        expect(Reflect.getMetadata(IS_PUBLIC_KEY, (c.prototype as any)[k])).toBeUndefined();
      }
    }
  });
});
