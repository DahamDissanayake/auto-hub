'use client'
import { useEffect, useRef, type ReactNode } from 'react'

export default function EditDrawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeRef.current(); return }
      if (e.key !== 'Tab' || !ref.current) return
      const f = Array.from(ref.current.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter((x) => !(x as HTMLButtonElement).disabled)
      if (f.length === 0) { e.preventDefault(); return }
      const first = f[0], last = f[f.length - 1], cur = document.activeElement
      if (e.shiftKey && (cur === first || cur === ref.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (cur === last || !ref.current.contains(cur))) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', h)
    return () => { document.removeEventListener('keydown', h); prev?.focus?.() }
  }, [])
  return (
    <>
      <div className="scrim on" data-testid="edit-scrim" onClick={onClose} />
      <aside ref={ref} tabIndex={-1} className="drawer on edit-drawer" role="dialog" aria-modal="true" aria-labelledby="ed-title">
        <div className="dtop">
          <h2 id="ed-title">{title}</h2>
          <button type="button" className="x" aria-label="Close" onClick={onClose}>&times;</button>
        </div>
        {children}
      </aside>
    </>
  )
}
