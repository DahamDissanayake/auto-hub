import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import { safeArt } from './safeArt'

describe('safeArt', () => {
  it('accepts a normal svg and the real seed art', () => {
    expect(safeArt('<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>')).not.toBeNull()
    const seed = JSON.parse(readFileSync(resolve(process.cwd(), '../backend/src/research/seed/reflex-vla.json'), 'utf8'))
    for (const art of seed.ART as string[]) expect(safeArt(art)).toBe(art)
  })
  it('omits null and non-svg', () => {
    expect(safeArt(null)).toBeNull()
    expect(safeArt('<div></div>')).toBeNull()
  })
  const bad: [string, string][] = [
    ['script', '<svg><script>x</script></svg>'], ['iframe', '<svg><IFRAME src=x></svg>'],
    ['foreignObject', '<svg><foreignObject/></svg>'], ['embed', '<svg><embed/></svg>'], ['object', '<svg><object/></svg>'],
    ['javascript:', '<svg><a href="JavaScript:x"/></svg>'], ['data:text/html', '<svg><a href="data:text/html,x"/></svg>'],
    ['animate href', '<svg><animate href="#a"/></svg>'], ['set href', '<svg><set xlink:href="#a"/></svg>'],
    ['onload', '<svg onload="x()"></svg>'], ['onclick spaced', '<svg><a ONCLICK = "x"/></svg>'],
  ]
  it.each(bad)('rejects %s', (_n, s) => expect(safeArt(s)).toBeNull())
})
