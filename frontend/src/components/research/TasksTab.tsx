'use client'
import { useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useResearchActions } from '@/lib/hooks/useResearch'
import { deriveReady, projectProgress } from '@/lib/research/derive'
import type { ProjectDetail, ResearchPhase, ResearchTask } from '@/lib/research/types'
import { safeArt } from '@/lib/research/safeArt'
import TaskCard from './TaskCard'
import EditDrawer from './EditDrawer'
import TaskForm from './forms/TaskForm'
import PhaseForm from './forms/PhaseForm'
import TaskFilters, { type Filters } from './TaskFilters'

export default function TasksTab({ project }: { project: ProjectDetail }) {
  const router = useRouter()
  const params = useSearchParams()
  const pathname = usePathname() ?? '/research'
  const { setDone } = useResearchActions()
  const [edit, setEdit] = useState<{ kind: 'task'; task?: ResearchTask; phaseId?: string | null } | { kind: 'phase'; phase?: ResearchPhase } | null>(null)
  const [filters, setFilters] = useState<Filters>({ ready: 'all', stream: '', critical: false, q: '' })

  const streams = useMemo(() => Array.from(new Set(project.tasks.map((t) => t.workstream).filter(Boolean) as string[])), [project.tasks])
  const readySet = useMemo(() => new Set(project.tasks.filter((t) => deriveReady(t, project.tasks)).map((t) => t.code)), [project.tasks])

  const q = filters.q.trim().toLowerCase()
  const visible = (t: ResearchTask) => {
    const ready = readySet.has(t.code)
    if (filters.ready === 'ready' && !ready) return false
    if (filters.ready === 'waiting' && (t.done || ready)) return false
    if (filters.stream && t.workstream !== filters.stream) return false
    if (filters.critical && !t.critical) return false
    if (q && !`${t.title} ${t.code} ${t.steps.join(' ')}`.toLowerCase().includes(q)) return false
    return true
  }
  const shown = project.tasks.filter(visible)
  const byCode = useMemo(() => new Map(project.tasks.map((t) => [t.code, t])), [project.tasks])
  const waitingOn = (t: ResearchTask) => t.dependsOn.filter((c) => byCode.get(c)?.done !== true)

  const open = (code: string) => {
    const p = new URLSearchParams(params.toString())
    p.set('task', code)
    router.replace(`${pathname}?${p.toString()}`)
  }

  const phases = [...project.phases].sort((a, b) => a.position - b.position)
  const orphan = shown.filter((t) => !phases.some((p) => p.id === t.phaseId))

  const renderCards = (list: ResearchTask[]) => (
    <div className="cards">
      {list.map((t) => (
        <TaskCard key={t.id} task={t} ready={readySet.has(t.code)} waitingOn={waitingOn(t)}
          onOpen={() => open(t.code)} onEdit={() => setEdit({ kind: 'task', task: t })} onToggle={() => setDone.mutate({ id: t.id, done: !t.done })} />
      ))}
    </div>
  )

  return (
    <div className="rs-tasks" style={{ padding: '0 max(5vw, 16px) 48px' }}>
      <div className="ef-bar">
        <button type="button" className="ef-btn" onClick={() => setEdit({ kind: 'phase' })}>Add phase</button>
        <button type="button" className="ef-btn" onClick={() => setEdit({ kind: 'task' })}>Add task</button>
      </div>
      <TaskFilters filters={filters} onChange={setFilters} streams={streams} />
      <p className="count" aria-live="polite">Showing {shown.length} of {project.tasks.length} tasks</p>
      {shown.length === 0 && <p className="empty">No tasks match these filters.</p>}
      {phases.map((ph) => {
        const all = project.tasks.filter((t) => t.phaseId === ph.id)
        const list = shown.filter((t) => t.phaseId === ph.id)
        if (list.length === 0 && all.length > 0) return null
        const prog = projectProgress(all)
        const art = safeArt(ph.art)
        return (
          <section className="phase" key={ph.id}>
            <div className="ph" style={art ? undefined : { gridTemplateColumns: '1fr' }}>
              {art && <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />}
              <div>
                <h3>{ph.name}</h3>
                <div className="ef-bar">
                  <button type="button" className="ef-btn" aria-label={`Edit phase ${ph.name}`} onClick={() => setEdit({ kind: 'phase', phase: ph })}>Edit phase</button>
                  <button type="button" className="ef-btn" aria-label={`Add task to ${ph.name}`} onClick={() => setEdit({ kind: 'task', phaseId: ph.id })}>Add task</button>
                </div>
                {ph.week && <p className="when">{ph.week}</p>}
                {ph.lede && <p>{ph.lede}</p>}
                {ph.gateCode && <p className="gate">Gate <b>{ph.gateCode}</b></p>}
                <div className="mini"><span>{prog.done} / {prog.total}</span><div className="bar"><i style={{ width: `${prog.percent}%` }} /></div></div>
              </div>
            </div>
            {renderCards(list)}
          </section>
        )
      })}
      {edit && (
        <EditDrawer title={edit.kind === 'phase' ? (edit.phase ? 'Edit phase' : 'Add phase') : (edit.task ? `Edit ${edit.task.code}` : 'Add task')} onClose={() => setEdit(null)}>
          {edit.kind === 'phase'
            ? <PhaseForm key={edit.phase?.id ?? 'new'} project={project} phase={edit.phase} onDone={() => setEdit(null)} />
            : <TaskForm key={edit.task?.id ?? `new-${edit.phaseId ?? ''}`} project={project} task={edit.task} defaultPhaseId={edit.phaseId} onDone={() => setEdit(null)} />}
        </EditDrawer>
      )}
      {orphan.length > 0 && <section className="phase">{renderCards(orphan)}</section>}
    </div>
  )
}
