'use client'
import { useEffect, useRef, useState } from 'react'
import { useTimezone } from '@/lib/context/TimezoneContext'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ThreadEntry as Entry } from '@/lib/research/types'
import AuthImage from './AuthImage'

function Lightbox({ imageId, onClose }: { imageId: string; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); closeRef.current() } }
    document.addEventListener('keydown', h, true)
    return () => { document.removeEventListener('keydown', h, true); prev?.focus?.() }
  }, [])
  return (
    <div className="tlight" role="dialog" aria-modal="true" aria-label="Image preview" ref={ref} tabIndex={-1} onClick={onClose}>
      <button type="button" className="tbtn" aria-label="Close preview" onClick={onClose}>&times;</button>
      <AuthImage imageId={imageId} alt="Enlarged image" />
    </div>
  )
}

export default function ThreadEntry({ entry }: { entry: Entry }) {
  const tz = useTimezone()
  const { editEntry, hideEntry, deleteEntry } = useResearchActions()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(entry.body)
  const [confirming, setConfirming] = useState(false)
  const [zoom, setZoom] = useState<string | null>(null)
  const liRef = useRef<HTMLLIElement>(null)
  const [err, setErr] = useState<string | null>(null)
  const when = new Date(entry.createdAt).toLocaleString('en-GB', { timeZone: tz, dateStyle: 'medium', timeStyle: 'short' })
  const canSave = draft.trim() !== '' || entry.images.length > 0

  const msgOf = (e: any, d: string) => e?.response?.data?.message ?? d
  const toggleHide = async () => {
    setErr(null)
    try { await hideEntry.mutateAsync({ id: entry.id, hidden: !entry.hidden }) }
    catch (e) { setErr(msgOf(e, 'Could not update visibility.')) }
  }
  const del = async () => {
    setErr(null)
    const region = liRef.current?.closest('.thread')?.querySelector<HTMLElement>('h4')
    try { await deleteEntry.mutateAsync(entry.id); region?.focus() }
    catch (e) { setConfirming(false); setErr(msgOf(e, 'Could not delete.')) }
  }
  const save = async () => {
    setErr(null)
    try { await editEntry.mutateAsync({ id: entry.id, body: draft.trim() }); setEditing(false) }
    catch (e: any) { setErr(e?.response?.data?.message ?? 'Could not save.') }
  }
  return (
    <li className="tentry" ref={liRef}>
      <div className="thead">
        <time dateTime={entry.createdAt}>{when}</time>
        {entry.editedAt && <span className="tmeta">edited</span>}
        {entry.hidden && <span className="chip tbadge">Hidden from public</span>}
      </div>
      {editing ? (
        <div>
          <textarea aria-label="Edit note" value={draft} rows={3} onChange={(e) => setDraft(e.target.value)} />
          <div className="trow">
            <button type="button" className="tbtn tprimary" disabled={!canSave || editEntry.isPending} onClick={save}>Save</button>
            <button type="button" className="tbtn" onClick={() => { setEditing(false); setDraft(entry.body); setErr(null) }}>Cancel</button>
          </div>
        </div>
      ) : entry.body ? <p className="tbody">{entry.body}</p> : null}
      {entry.images.length > 0 && (
        <div className="tthumbs">
          {entry.images.map((im, i) => (
            <button key={im.id} type="button" className="tthumb" aria-label={`Enlarge image ${i + 1}`} onClick={() => setZoom(im.id)}>
              <AuthImage imageId={im.id} alt={`Attachment ${i + 1}`} />
            </button>
          ))}
        </div>
      )}
      {err && <p role="alert" className="terr">{err}</p>}
      {confirming ? (
        <div className="trow" role="alertdialog" aria-label="Confirm delete">
          <span>Delete this entry?</span>
          <button type="button" className="tbtn tdanger" onClick={del}>Confirm delete</button>
          <button type="button" className="tbtn" onClick={() => setConfirming(false)}>Keep</button>
        </div>
      ) : !editing && (
        <div className="trow">
          <button type="button" className="tbtn" onClick={() => { setDraft(entry.body); setEditing(true) }}>Edit</button>
          <button type="button" className="tbtn" onClick={() => toggleHide()}>{entry.hidden ? 'Unhide' : 'Hide'}</button>
          <button type="button" className="tbtn" onClick={() => setConfirming(true)}>Delete</button>
        </div>
      )}
      {zoom && <Lightbox imageId={zoom} onClose={() => setZoom(null)} />}
    </li>
  )
}
