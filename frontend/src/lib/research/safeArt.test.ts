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
  it('accepts allowed entities and local url() refs unchanged', () => {
    const ok = '<svg viewBox="0 0 1 1"><text x="1">a &amp; b &lt; &#39;</text><rect fill="url(#g)"/></svg>'
    expect(safeArt(ok)).toBe(ok)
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
    ['svg/onload', '<svg/onload=alert(1)>'], ['image/onerror', '<svg><image/href=x/onerror=alert(1)></svg>'],
    ['unspaced onclick', '<svg><a href="x"onclick=alert(1)></a></svg>'], ['entity js', '<svg><a href="&#106;avascript:alert(1)"></a></svg>'],
    ['style el', '<svg><style>x</style></svg>'], ['use', '<svg><use href="#a"/></svg>'], ['style attr', '<svg style="x"></svg>'],
    ['href attr', '<svg><path href="x"/></svg>'], ['external url()', '<svg><rect fill="url(http://x)"/></svg>'],
    ['comment', '<svg><!-- x --></svg>'], ['cdata', '<svg><![CDATA[x]]></svg>'], ['pi', '<svg><?x?></svg>'],
    ['bad entity text', '<svg><text>&nbsp;</text></svg>'], ['stray lt', '<svg><text>a < b</text></svg>'],
    ['unbalanced', '<svg><g></svg>'], ['NUL', '<svg>\u0000</svg>'], ['trailing root', '<svg></svg><svg></svg>'],
    ['onload', '<svg onload="x()"></svg>'], ['onclick spaced', '<svg><a ONCLICK = "x"/></svg>'],
  ]
  it.each(bad)('rejects %s', (_n, s) => expect(safeArt(s)).toBeNull())
})
