/** Build a relative query link from the current params with overrides (undefined/'' removes). */
export type SP = Record<string, string | string[] | undefined>
export function qs(sp: SP, over: Record<string, string | undefined>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) { const s = Array.isArray(v) ? v[0] : v; if (s) p.set(k, s) }
  for (const [k, v] of Object.entries(over)) { if (v) p.set(k, v); else p.delete(k) }
  const s = p.toString()
  return s ? `?${s}` : '?'
}
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
