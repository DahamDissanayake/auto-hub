/** Mirrors the backend normalizeHostname (lowercase, strip port and trailing dot). */
export function resolveHost(h: Headers): string {
  const raw = (h.get('x-forwarded-host')?.split(',')[0] ?? h.get('host') ?? '').trim().toLowerCase()
  return raw.replace(/\.$/, '').replace(/:\d+$/, '').replace(/\.$/, '')
}
