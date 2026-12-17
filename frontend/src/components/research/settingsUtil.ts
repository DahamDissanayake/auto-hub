export function errMsg(e: unknown, fallback = 'Something went wrong'): string {
  const m = (e as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message
  if (Array.isArray(m)) return m.join(', ')
  return m || (e instanceof Error ? e.message : fallback)
}
export function isHttpUrl(v: string): boolean {
  try { const u = new URL(v); return u.protocol === 'http:' || u.protocol === 'https:' } catch { return false }
}
