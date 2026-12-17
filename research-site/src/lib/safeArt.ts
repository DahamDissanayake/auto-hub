const ELEMENTS = new Set(['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan',
  'title', 'desc', 'marker', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'pattern'])
const ATTRS = new Set(['viewbox', 'xmlns', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'd', 'points',
  'transform', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-opacity',
  'fill-opacity', 'opacity', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline', 'class', 'id', 'role', 'aria-label',
  'aria-hidden', 'marker-end', 'marker-start', 'offset', 'stop-color', 'stop-opacity', 'gradientunits', 'gradienttransform',
  'refx', 'refy', 'markerwidth', 'markerheight', 'orient', 'preserveaspectratio', 'clip-path', 'mask', 'patternunits', 'color'])

const TAG = /<(\/?)([A-Za-z][A-Za-z0-9]*)((?:\s+[^\s"'<>\/=&]+\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))*)\s*(\/?)>/y
const ATTR = /\s+([^\s"'<>\/=&]+)\s*=\s*(?:"([^"<>]*)"|'([^'<>]*)')/g
const CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/

function valueOk(v: string): boolean {
  if (/[&<]/.test(v) || /javascript/i.test(v) || /data:/i.test(v)) return false
  const re = /url\(/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(v))) {
    if (!/^url\(\s*['"]?#[\w.-]+['"]?\s*\)/i.test(v.slice(m.index))) return false
  }
  return true
}

/** Strict allowlist sanitizer: returns the input unchanged if it is a plain SVG, else null. */
export function safeArt(svg: string | null): string | null {
  if (!svg || !svg.startsWith('<svg') || CONTROL.test(svg)) return null
  const stack: string[] = []
  let i = 0
  let closedRoot = false
  while (i < svg.length) {
    if (svg[i] === '<') {
      TAG.lastIndex = i
      const m = TAG.exec(svg)
      if (!m || closedRoot) return null
      const [whole, close, rawName, attrs, selfClose] = m
      const name = rawName.toLowerCase()
      if (!ELEMENTS.has(name)) return null
      if (close) {
        if (attrs || selfClose || stack.pop() !== name) return null
        if (stack.length === 0) closedRoot = true
      } else {
        if (stack.length === 0 && name !== 'svg') return null
        ATTR.lastIndex = 0
        let a: RegExpExecArray | null
        while ((a = ATTR.exec(attrs))) {
          if (!ATTRS.has(a[1].toLowerCase()) || !valueOk(a[2] ?? a[3] ?? '')) return null
        }
        if (selfClose) { if (stack.length === 0) closedRoot = true }
        else stack.push(name)
      }
      i += whole.length
    } else {
      let j = svg.indexOf('<', i)
      if (j < 0) j = svg.length
      const text = svg.slice(i, j)
      if (/&(?!(amp|lt|gt|quot|#39);)/.test(text)) return null
      if (stack.length === 0 && text.trim()) return null
      i = j
    }
  }
  return stack.length === 0 && closedRoot ? svg : null
}
