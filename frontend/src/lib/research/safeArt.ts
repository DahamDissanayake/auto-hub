const BAD = [
  /<script/i, /<iframe/i, /<foreignobject/i, /<embed/i, /<object/i,
  /javascript:/i, /data:text\/html/i,
  /<(animate|set)\b[^>]*href/i,
  /\son[a-z]+\s*=/i,
]

/** Phase art is trusted seed data; still refuse anything that is not a plain, script-free SVG. */
export function safeArt(svg: string | null): string | null {
  if (!svg) return null
  if (!/^\s*<svg/i.test(svg)) return null
  if (BAD.some((r) => r.test(svg))) return null
  return svg
}
