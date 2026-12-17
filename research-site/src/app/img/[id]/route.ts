import { fetchImage, UUID_RE } from '@/lib/backend'

const bare404 = () => new Response(null, { status: 404 })

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  if (!UUID_RE.test(params.id)) return bare404()
  const r = await fetchImage(params.id)
  if (!r || r.status !== 200 || !r.body) return bare404()
  return new Response(r.body, {
    status: 200,
    headers: {
      'Content-Type': r.headers.get('content-type') ?? 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=300',
    },
  })
}
