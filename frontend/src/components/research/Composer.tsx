'use client'
import { useEffect, useRef, useState } from 'react'

export const MAX_IMAGES = 10
export const MAX_BYTES = 8 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

interface Props { onSubmit: (v: { body: string; files: File[] }) => Promise<unknown> | void; pending?: boolean; error?: string | null }
interface Pic { file: File; url: string }

export default function Composer({ onSubmit, pending, error }: Props) {
  const [body, setBody] = useState('')
  const [pics, setPics] = useState<Pic[]>([])
  const [msgs, setMsgs] = useState<string[]>([])
  const picsRef = useRef<Pic[]>([])
  picsRef.current = pics
  useEffect(() => () => { picsRef.current.forEach((p) => URL.revokeObjectURL(p.url)) }, [])

  const add = (list: FileList | null) => {
    if (!list) return
    const next = [...pics]
    const errs: string[] = []
    for (const f of Array.from(list)) {
      if (next.some((p) => p.file.name === f.name && p.file.size === f.size && p.file.lastModified === f.lastModified)) errs.push(`${f.name}: already added.`)
      else if (!TYPES.includes(f.type)) errs.push(`${f.name}: only JPG, PNG, WebP or GIF images are allowed.`)
      else if (f.size > MAX_BYTES) errs.push(`${f.name}: image is larger than 8 MB.`)
      else if (next.length >= MAX_IMAGES) errs.push(`At most ${MAX_IMAGES} images per entry.`)
      else next.push({ file: f, url: URL.createObjectURL(f) })
    }
    setPics(next)
    setMsgs(errs)
  }
  const remove = (i: number) => {
    URL.revokeObjectURL(pics[i].url)
    setPics(pics.filter((_, j) => j !== i))
    setMsgs([])
  }
  const empty = body.trim() === '' && pics.length === 0
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (empty || pending) return
    try {
      await onSubmit({ body: body.trim(), files: pics.map((p) => p.file) })
      pics.forEach((p) => URL.revokeObjectURL(p.url))
      setPics([]); setBody(''); setMsgs([])
    } catch { /* error shown via prop */ }
  }
  return (
    <form className="tcomposer" onSubmit={submit}>
      <textarea aria-label="Add a note" placeholder="Add a note…" value={body} onChange={(e) => setBody(e.target.value)} rows={3} />
      <div className="tthumbs">
        {pics.map((p, i) => (
          <div key={p.url} className="tthumb">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`Selected image ${i + 1}`} />
            <button type="button" aria-label={`Remove image ${i + 1}`} onClick={() => remove(i)}>&times;</button>
          </div>
        ))}
      </div>
      <div className="trow">
        <label className="tbtn tpick">
          Add images
          <input type="file" accept={TYPES.join(',')} multiple aria-label="Add images"
            onChange={(e) => { add(e.target.files); e.target.value = '' }} />
        </label>
        <button type="submit" className="tbtn tprimary" disabled={empty || pending}>{pending ? 'Posting…' : 'Post'}</button>
      </div>
      {msgs.length > 0 && <div role="alert" className="terr">{msgs.map((m, i) => <p key={i}>{m}</p>)}</div>}
      {error && <p role="alert" className="terr">{error}</p>}
    </form>
  )
}
