import { UnauthorizedException } from '@nestjs/common';
import { SiteKeyGuard } from './site-key.guard';

const ctx = (key?: string) => ({ switchToHttp: () => ({ getRequest: () => ({ headers: key === undefined ? {} : { 'x-research-site-key': key } }) }) }) as any;

describe('SiteKeyGuard', () => {
  const old = process.env.RESEARCH_SITE_KEY;
  afterEach(() => { if (old === undefined) delete process.env.RESEARCH_SITE_KEY; else process.env.RESEARCH_SITE_KEY = old; });
  const g = new SiteKeyGuard();
  it('rejects missing header', () => { process.env.RESEARCH_SITE_KEY = 'secret'; expect(() => g.canActivate(ctx())).toThrow(UnauthorizedException); });
  it('rejects wrong key', () => {
    process.env.RESEARCH_SITE_KEY = 'secret';
    expect(() => g.canActivate(ctx('nope'))).toThrow(UnauthorizedException);
    expect(() => g.canActivate(ctx('secreu'))).toThrow(UnauthorizedException);
  });
  it('rejects when env unset even with empty header', () => {
    delete process.env.RESEARCH_SITE_KEY;
    expect(() => g.canActivate(ctx(''))).toThrow(UnauthorizedException);
    process.env.RESEARCH_SITE_KEY = '';
    expect(() => g.canActivate(ctx(''))).toThrow(UnauthorizedException);
  });
  it('accepts matching key', () => { process.env.RESEARCH_SITE_KEY = 'secret'; expect(g.canActivate(ctx('secret'))).toBe(true); });
});
