import 'server-only'
import type { ProjectDetail, ThreadEntry } from './types'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export type PublicProject = Omit<ProjectDetail, 'domains'>
export type PublicEntry = Pick<ThreadEntry, 'id' | 'body' | 'createdAt' | 'editedAt' | 'images'>

const TIMEOUT_MS = 8000
const base = () => (process.env.BACKEND_URL || 'http://backend:4000').replace(/\/$/, '') + '/api/public/research'
const keyHeaders = (): Record<string, string> => ({ 'X-Research-Site-Key': process.env.RESEARCH_SITE_KEY ?? '' })

export async function fetchByHost(host: string): Promise<PublicProject | null> {
  try {
    const r = await fetch(`${base()}/by-host?host=${encodeURIComponent(host)}`, { headers: keyHeaders(), signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: 30 } } as RequestInit)
    return r.status === 200 ? ((await r.json()) as PublicProject) : null
  } catch { return null }
}

export async function fetchThread(taskId: string): Promise<PublicEntry[]> {
  if (!UUID_RE.test(taskId)) return []
  try {
    const r = await fetch(`${base()}/tasks/${taskId}/thread`, { headers: keyHeaders(), cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) })
    return r.status === 200 ? ((await r.json()) as PublicEntry[]) : []
  } catch { return [] }
}

/** Raw backend response for the image proxy (caller validates the id). */
export async function fetchImage(id: string): Promise<Response | null> {
  if (!UUID_RE.test(id)) return null
  try { return await fetch(`${base()}/images/${id}`, { headers: keyHeaders(), cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) }) } catch { return null }
}
