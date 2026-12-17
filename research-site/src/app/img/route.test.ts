import { describe, it, expect, vi, afterEach } from 'vitest'
import { GET as imgGET } from './[id]/route'
import { GET as threadGET } from '../thread/[taskId]/route'

const UUID = '123e4567-e89b-12d3-a456-426614174000'
afterEach(() => { vi.unstubAllGlobals() })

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
  it('thread proxy rejects non-UUID', async () => {
    const r = await threadGET(new Request('http://x'), { params: { taskId: 'nope' } })
    expect(r.status).toBe(404)
  })
})
