import { describe, it, expect, vi, afterEach } from 'vitest'
import { fetchByHost, fetchThread, fetchImage } from './backend'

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
  it('url-encodes the host into a single query value on the fixed path', async () => {
    vi.stubEnv('BACKEND_URL', 'http://be:1')
    const f = vi.fn().mockResolvedValue(new Response('{}', { status: 200 })); vi.stubGlobal('fetch', f)
    await fetchByHost('a&x=1/..')
    const u = new URL(f.mock.calls[0][0])
    expect(u.pathname).toBe('/api/public/research/by-host')
    expect([...u.searchParams.keys()]).toEqual(['host'])
    expect(u.searchParams.get('host')).toBe('a&x=1/..')
  })
  it('guards non-UUIDs and uses a timeout signal', async () => {
    const f = vi.fn().mockResolvedValue(new Response('[]', { status: 200 })); vi.stubGlobal('fetch', f)
    expect(await fetchImage('../x')).toBeNull(); expect(await fetchThread('nope')).toEqual([]); expect(f).not.toHaveBeenCalled()
    await fetchByHost('a.b')
    expect(f.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
  })
})
