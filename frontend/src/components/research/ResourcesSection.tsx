'use client'
import { useState } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail } from '@/lib/research/types'
import { errMsg, isHttpUrl } from './settingsUtil'

export default function ResourcesSection({ project }: { project: ProjectDetail }) {
  const { addResource, removeResource } = useResearchActions()
  const [label, setLabel] = useState('')
  const [url, setUrl] = useState('')
  const [err, setErr] = useState<string | null>(null)

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!label.trim()) return setErr('Label is required')
    if (!isHttpUrl(url.trim())) return setErr('URL must start with http:// or https://')
    try {
      await addResource.mutateAsync({ id: project.id, label: label.trim(), url: url.trim() })
      setLabel(''); setUrl(''); setErr(null)
    } catch (x) { setErr(errMsg(x)) }
  }
  async function remove(rid: string) {
    try { await removeResource.mutateAsync({ id: project.id, rid }); setErr(null) } catch (x) { setErr(errMsg(x)) }
  }
  return (
    <section className="rs-card set-sec">
      <h3>Resources</h3>
      <ul className="set-list">
        {project.resources.map((r) => (
          <li key={r.id}>
            {/^https?:\/\//i.test(r.url)
              ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.label}</a>
              : <span>{r.label}</span>}
            <span className="rs-dim rs-mono">{r.url}</span>
            <button type="button" className="set-btn" aria-label={`Remove ${r.label}`} disabled={removeResource.isPending} onClick={() => remove(r.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="set-row">
        <label>Label<input value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label>URL<input value={url} onChange={(e) => setUrl(e.target.value)} /></label>
        <button type="submit" className="set-btn" disabled={addResource.isPending}>Add resource</button>
      </form>
      {err && <p role="alert" className="set-err">{err}</p>}
    </section>
  )
}
