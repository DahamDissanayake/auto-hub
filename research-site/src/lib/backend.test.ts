import { describe, it, expect, vi, afterEach } from 'vitest'
import { fetchByHost, fetchThread } from './backend'

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('backend', () => {
  it('fetchByHost sends the site key header', async () => {
    vi.stubEnv('RESEARCH_SITE_KEY', 'k123'); vi.stubEnv('BACKEND_URL', 'http://be:1')
    const f = vi.fn().mockResolvedValue(new Response(JSON.stringify({ name: 'P' }), { status: 200 }))
    vi.stubGlobal('fetch', f)
    expect(await fetchByHost('a.b')).toEqual({ name: 'P' })
    const [url, init] = f.mock.calls[0]
    expect(url).toBe('http://be:1/api/public/research/by-host?host=a.b')
    expect(init.headers['X-Research-Site-Key']).toBe('k123')
    expect(init.next.revalidate).toBe(30)
  })
  it('returns null on 404 and on fetch failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })))
    expect(await fetchByHost('a.b')).toBeNull()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')))
    expect(await fetchByHost('a.b')).toBeNull()
    expect(await fetchThread('x')).toEqual([])
  })
})
