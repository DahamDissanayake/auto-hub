import { describe, it, expect } from 'vitest'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const cfg = require('../next.config.js')

describe('next.config', () => {
  it('sets security headers and standalone output', async () => {
    expect(cfg.output).toBe('standalone')
    const h = Object.fromEntries((await cfg.headers())[0].headers.map((x: any) => [x.key, x.value]))
    expect(h['X-Frame-Options']).toBe('DENY')
    expect(h['X-Content-Type-Options']).toBe('nosniff')
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(h['Content-Security-Policy']).toContain("frame-ancestors 'none'")
    expect(h['Content-Security-Policy']).toContain("default-src 'self'")
  })
})
