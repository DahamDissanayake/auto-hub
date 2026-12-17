import type { ProjectDetail, ThreadEntry } from './types'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export type PublicProject = Omit<ProjectDetail, 'domains'>
export type PublicEntry = Pick<ThreadEntry, 'id' | 'body' | 'createdAt' | 'editedAt' | 'images'>

const base = () => (process.env.BACKEND_URL || 'http://backend:4000').replace(/\/$/, '') + '/api/public/research'
const keyHeaders = (): Record<string, string> => ({ 'X-Research-Site-Key': process.env.RESEARCH_SITE_KEY ?? '' })

export async function fetchByHost(host: string): Promise<PublicProject | null> {
  try {
    const r = await fetch(`${base()}/by-host?host=${encodeURIComponent(host)}`, { headers: keyHeaders(), next: { revalidate: 30 } } as RequestInit)
    return r.status === 200 ? ((await r.json()) as PublicProject) : null
  } catch { return null }
}

export async function fetchThread(taskId: string): Promise<PublicEntry[]> {
  if (!UUID_RE.test(taskId)) return []
  try {
    const r = await fetch(`${base()}/tasks/${taskId}/thread`, { headers: keyHeaders(), cache: 'no-store' })
    return r.status === 200 ? ((await r.json()) as PublicEntry[]) : []
  } catch { return [] }
}

/** Raw backend response for the image proxy (caller validates the id). */
export async function fetchImage(id: string): Promise<Response | null> {
  try { return await fetch(`${base()}/images/${id}`, { headers: keyHeaders(), cache: 'no-store' }) } catch { return null }
}

export async function fetchThreadRaw(taskId: string): Promise<Response | null> {
  try { return await fetch(`${base()}/tasks/${taskId}/thread`, { headers: keyHeaders(), cache: 'no-store' }) } catch { return null }
}
