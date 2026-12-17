import { fetchThreadRaw, UUID_RE } from '@/lib/backend'

const bare404 = () => new Response(null, { status: 404 })

export async function GET(_req: Request, { params }: { params: { taskId: string } }) {
  if (!UUID_RE.test(params.taskId)) return bare404()
  const r = await fetchThreadRaw(params.taskId)
  if (!r || r.status !== 200) return bare404()
  return new Response(await r.text(), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
  })
}
