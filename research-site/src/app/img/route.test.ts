import { describe, it, expect, vi, afterEach } from 'vitest'
import { GET as imgGET } from './[id]/route'

const UUID = '123e4567-e89b-12d3-a456-426614174000'
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('img proxy', () => {
  it('rejects a non-UUID without calling the backend', async () => {
    const f = vi.fn(); vi.stubGlobal('fetch', f)
    const r = await imgGET(new Request('http://x/img/abc'), { params: { id: 'abc' } })
    expect(r.status).toBe(404); expect(f).not.toHaveBeenCalled()
  })
  it('maps backend 404 (and any non-200) to bare 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('secret', { status: 500 })))
    const r = await imgGET(new Request('http://x'), { params: { id: UUID } })
    expect(r.status).toBe(404); expect(await r.text()).toBe('')
  })
  it('streams bytes with safe headers and sends the key', async () => {
    vi.stubEnv('RESEARCH_SITE_KEY', 'kk')
    const f = vi.fn().mockResolvedValue(new Response('PNG', { status: 200, headers: { 'content-type': 'image/png' } }))
    vi.stubGlobal('fetch', f)
    const r = await imgGET(new Request('http://x'), { params: { id: UUID } })
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toBe('image/png')
    expect(r.headers.get('x-content-type-options')).toBe('nosniff')
    expect(r.headers.get('cache-control')).toBe('public, max-age=300')
    expect(f.mock.calls[0][1].headers['X-Research-Site-Key']).toBe('kk')
    expect(await r.text()).toBe('PNG')
  })
  it.each(['image/svg+xml', 'text/html', 'application/octet-stream', null])('rejects content-type %s with bare 404', async (ct) => {
    const h: Record<string, string> = ct ? { 'content-type': ct } : {}
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<svg/>', { status: 200, headers: h })))
    const r = await imgGET(new Request('http://x'), { params: { id: UUID } })
    expect(r.status).toBe(404); expect(await r.text()).toBe('')
  })
  it('accepts an allowed type with parameters, case-insensitively', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('x', { status: 200, headers: { 'content-type': 'Image/JPEG; charset=x' } })))
    const r = await imgGET(new Request('http://x'), { params: { id: UUID } })
    expect(r.status).toBe(200); expect(r.headers.get('content-type')).toBe('image/jpeg')
  })
  it('maps a backend timeout to 404 and sends an abort signal', async () => {
    const f = vi.fn().mockRejectedValue(new DOMException('t', 'TimeoutError')); vi.stubGlobal('fetch', f)
    const r = await imgGET(new Request('http://x'), { params: { id: UUID } })
    expect(r.status).toBe(404); expect(f.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal)
  })
  it('never leaks the site key in response headers', async () => {
    vi.stubEnv('RESEARCH_SITE_KEY', 'sekret-key')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('P', { status: 200, headers: { 'content-type': 'image/png' } })))
    const r = await imgGET(new Request('http://x'), { params: { id: UUID } })
    expect(JSON.stringify([...r.headers.entries()])).not.toContain('sekret-key')
  })
})
