'use client'
import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail } from '@/lib/research/types'
import { errMsg } from './settingsUtil'

export function VisibilitySection({ project }: { project: ProjectDetail }) {
  const { updateProject } = useResearchActions()
  const [confirm, setConfirm] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const isPublic = project.visibility === 'public'

  async function apply(v: 'public' | 'hidden') {
    setConfirm(false)
    try { await updateProject.mutateAsync({ id: project.id, body: { visibility: v } }); setErr(null) } catch (x) { setErr(errMsg(x)) }
  }
  return (
    <section className="rs-card set-sec">
      <h3>Visibility</h3>
      <div className="set-row">
        <button type="button" role="switch" aria-checked={isPublic} aria-label="Public" className="set-btn"
          onClick={() => (isPublic ? apply('hidden') : setConfirm(true))}>
          {isPublic ? 'Public' : 'Hidden'}
        </button>
        <span className="rs-muted">{isPublic ? 'Visible on the public site.' : 'Not visible publicly.'}</span>
      </div>
      {confirm && (
        <div role="alertdialog" className="set-warn">
          <p>Warning: anyone with the subdomain URL can read this project.</p>
          <button type="button" className="set-btn" disabled={updateProject.isPending} onClick={() => apply('public')}>Make public</button>
          <button type="button" className="set-btn" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      )}
      {err && <p role="alert" className="set-err">{err}</p>}
    </section>
  )
}

export function DangerSection({ project }: { project: ProjectDetail }) {
  const { deleteProject } = useResearchActions()
  const router = useRouter()
  const params = useSearchParams()
  const [typed, setTyped] = useState('')
  const [err, setErr] = useState<string | null>(null)

  async function del() {
    try {
      await deleteProject.mutateAsync(project.id)
      const next = new URLSearchParams(params.toString())
      next.delete('project')
      const q = next.toString()
      router.replace(q ? `/research?${q}` : '/research')
    } catch (x) { setErr(errMsg(x)) }
  }
  return (
    <section className="rs-card set-sec set-danger">
      <h3>Danger zone</h3>
      <p className="rs-muted">Deleting a project removes all of its data permanently.</p>
      <div className="set-row">
        <label>Type the project name to confirm<input value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
        <button type="button" className="set-btn set-btn-danger" disabled={typed !== project.name || deleteProject.isPending} onClick={del}>Delete project</button>
      </div>
      {err && <p role="alert" className="set-err">{err}</p>}
    </section>
  )
}
