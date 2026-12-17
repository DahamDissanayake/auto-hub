import { describe, it, expect } from 'vitest'
import { resolveHost } from './host'

describe('resolveHost', () => {
  it('prefers x-forwarded-host first value and strips port and trailing dot', () => {
    const h = new Headers({ 'x-forwarded-host': 'Research.Example.com.:8443, other.com', host: 'internal:3000' })
    expect(resolveHost(h)).toBe('research.example.com')
  })
  it('falls back to host', () => {
    expect(resolveHost(new Headers({ host: 'Foo.Bar:3000' }))).toBe('foo.bar')
  })
  it('returns empty string when no host', () => { expect(resolveHost(new Headers())).toBe('') })
})
