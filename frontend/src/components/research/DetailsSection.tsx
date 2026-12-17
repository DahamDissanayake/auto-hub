'use client'
import { useState } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail } from '@/lib/research/types'
import { errMsg, isHttpUrl } from './settingsUtil'

export default function DetailsSection({ project }: { project: ProjectDetail }) {
  const { updateProject } = useResearchActions()
  const [f, setF] = useState({
    name: project.name, summary: project.summary ?? '', startDate: project.startDate ?? '',
    endDate: project.endDate ?? '', deadlineLabel: project.deadlineLabel ?? '', deadlineDate: project.deadlineDate ?? '',
    repoUrl: project.repoUrl ?? '',
  })
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); setMsg(null) }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const name = f.name.trim()
    if (!name) return setMsg({ ok: false, text: 'Name is required' })
    if (f.startDate && f.endDate && f.endDate < f.startDate) return setMsg({ ok: false, text: 'End date must be on or after the start date' })
    const repo = f.repoUrl.trim()
    if (repo && !isHttpUrl(repo)) return setMsg({ ok: false, text: 'Repository URL must start with http:// or https://' })
    try {
      await updateProject.mutateAsync({
        id: project.id,
        body: {
          name, summary: f.summary, ...(f.startDate ? { startDate: f.startDate } : {}),
          endDate: f.endDate || null, deadlineLabel: f.deadlineLabel.trim() || null,
          deadlineDate: f.deadlineDate || null, repoUrl: repo || null,
        },
      })
      setMsg({ ok: true, text: 'Saved' })
    } catch (err) { setMsg({ ok: false, text: errMsg(err) }) }
  }

  return (
    <section className="rs-card set-sec">
      <h3>Project details</h3>
      <form onSubmit={save} className="set-grid">
        <label>Name<input value={f.name} onChange={set('name')} /></label>
        <label>Summary<textarea value={f.summary} onChange={set('summary')} rows={3} /></label>
        <label>Start date<input type="date" value={f.startDate} onChange={set('startDate')} /></label>
        <label>End date<input type="date" value={f.endDate} onChange={set('endDate')} /></label>
        <label>Deadline label<input value={f.deadlineLabel} onChange={set('deadlineLabel')} /></label>
        <label>Deadline date<input type="date" value={f.deadlineDate} onChange={set('deadlineDate')} /></label>
        <h3>Repository link</h3>
        <label>Repository URL<input value={f.repoUrl} onChange={set('repoUrl')} placeholder="https://github.com/..." /></label>
        <div className="set-row">
          <button type="submit" className="set-btn" disabled={updateProject.isPending}>Save</button>
          {msg && <span role={msg.ok ? 'status' : 'alert'} className={msg.ok ? 'set-ok' : 'set-err'}>{msg.text}</span>}
        </div>
      </form>
    </section>
  )
}
