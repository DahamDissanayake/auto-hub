import { fetchImage, UUID_RE } from '@/lib/backend'

const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp'])
const bare404 = () => new Response(null, { status: 404 })

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  if (!UUID_RE.test(params.id)) return bare404()
  const r = await fetchImage(params.id)
  if (!r || r.status !== 200 || !r.body) return bare404()
  const type = (r.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
  if (!ALLOWED.has(type)) { await r.body.cancel().catch(() => {}); return bare404() }
  return new Response(r.body, {
    status: 200,
    headers: {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=300',
    },
  })
}
