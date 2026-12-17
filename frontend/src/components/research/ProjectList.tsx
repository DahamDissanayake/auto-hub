'use client'
import { useState } from 'react'
import { useProjects, useResearchActions } from '@/lib/hooks/useResearch'

export default function ProjectList({ onOpen }: { onOpen: (id: string) => void }) {
  const { data: projects = [], isLoading, isError } = useProjects()
  const { createProject, importReflexVla } = useResearchActions()
  const [form, setForm] = useState({ name: '', startDate: '', endDate: '', deadlineLabel: '', deadlineDate: '' })
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const hasReflex = projects.some((p) => p.slug === 'reflex-vla')
  const idOf = (r: any): string | undefined => r?.id ?? r?.project?.id

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!form.name.trim()) { setError('Name is required'); return }
    if (form.startDate && form.endDate && form.endDate < form.startDate) { setError('End date must not be before start date'); return }
    try {
      const r = await createProject.mutateAsync({
        name: form.name.trim(),
        startDate: form.startDate || undefined,
        endDate: form.endDate || null,
        deadlineLabel: form.deadlineLabel || null,
        deadlineDate: form.deadlineDate || null,
      })
      const id = idOf(r); if (id) onOpen(id)
    } catch { setError('Could not create project') }
  }
  const doImport = async () => {
    setError(null)
    try { const id = idOf(await importReflexVla.mutateAsync()); if (id) onOpen(id) }
    catch { setError('Import failed') }
  }
  const inp = 'rs-card px-2 py-1 bg-transparent'
  return (
    <div className="p-6" style={{ maxWidth: 900, margin: '0 auto' }}>
      <h1 className="text-xl font-semibold mb-4">Research</h1>
      {isLoading && <p className="rs-muted">Loading...</p>}
      {isError && <p role="alert" className="text-red-400">Could not load projects</p>}
      <ul className="grid gap-3 mb-8">
        {projects.map((p) => {
          const pct = p.stats.total ? Math.round((p.stats.done / p.stats.total) * 100) : 0
          return (
            <li key={p.id}>
              <button className="rs-card w-full text-left p-4" onClick={() => onOpen(p.id)}>
                <div className="font-semibold">{p.name}</div>
                <div className="rs-muted text-sm">{p.stats.done} / {p.stats.total} tasks</div>
                <div className="bar mt-2"><i style={{ width: `${pct}%` }} /></div>
              </button>
            </li>
          )
        })}
      </ul>
      {!hasReflex && !isError && !isLoading && (
        <button className="rs-card px-3 py-2 mb-6" onClick={doImport} disabled={importReflexVla.isPending}>Import Reflex-VLA</button>
      )}
      <form onSubmit={submit} className="rs-card p-4 grid gap-3" aria-label="New project">
        <h2 className="font-semibold">New project</h2>
        <label className="grid gap-1 text-sm">Name<input className={inp} value={form.name} onChange={set('name')} /></label>
        <label className="grid gap-1 text-sm">Start<input className={inp} type="date" value={form.startDate} onChange={set('startDate')} /></label>
        <label className="grid gap-1 text-sm">End<input className={inp} type="date" value={form.endDate} onChange={set('endDate')} /></label>
        <label className="grid gap-1 text-sm">Deadline label<input className={inp} value={form.deadlineLabel} onChange={set('deadlineLabel')} /></label>
        <label className="grid gap-1 text-sm">Deadline date<input className={inp} type="date" value={form.deadlineDate} onChange={set('deadlineDate')} /></label>
        {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}
        <button type="submit" className="rs-card px-3 py-2" disabled={createProject.isPending}>Create project</button>
      </form>
    </div>
  )
}
