import { deriveReady, projectProgress } from '@/lib/derive'
import type { PublicProject } from '@/lib/backend'
import type { ResearchTask } from '@/lib/types'
import { safeArt } from '@/lib/safeArt'
import TaskCard from './TaskCard'
import { one, qs, type SP } from './links'

export default function TasksTab({ project, sp }: { project: PublicProject; sp: SP }) {
  const ready = one(sp.ready) === 'ready' ? 'ready' : one(sp.ready) === 'waiting' ? 'waiting' : 'all'
  const critical = one(sp.critical) === '1'
  const stream = one(sp.stream) ?? ''
  const q = (one(sp.q) ?? '').trim().toLowerCase()
  const streams = Array.from(new Set(project.tasks.map((t) => t.workstream).filter(Boolean) as string[]))
  const readySet = new Set(project.tasks.filter((t) => deriveReady(t, project.tasks)).map((t) => t.code))
  const visible = (t: ResearchTask) => {
    const r = readySet.has(t.code)
    if (ready === 'ready' && !r) return false
    if (ready === 'waiting' && (t.done || r)) return false
    if (stream && t.workstream !== stream) return false
    if (critical && !t.critical) return false
    if (q && !`${t.title} ${t.code} ${t.steps.join(' ')}`.toLowerCase().includes(q)) return false
    return true
  }
  const shown = project.tasks.filter(visible)
  const byCode = new Map(project.tasks.map((t) => [t.code, t]))
  const waitingOn = (t: ResearchTask) => t.dependsOn.filter((c) => byCode.get(c)?.done !== true)
  const phases = [...project.phases].sort((a, b) => a.position - b.position)
  const orphan = shown.filter((t) => !phases.some((p) => p.id === t.phaseId))
  const cards = (list: ResearchTask[]) => (
    <div className="cards">
      {list.map((t) => <TaskCard key={t.id} task={t} ready={readySet.has(t.code)} waitingOn={waitingOn(t)} href={qs(sp, { task: t.code })} />)}
    </div>
  )
  const seg = (items: [string, string][], cur: string, key: string, label: string) => (
    <div className="seg" role="group" aria-label={label}>
      {items.map(([v, l]) => <a key={v} href={qs(sp, { [key]: v || undefined, task: undefined })} aria-current={cur === v}>{l}</a>)}
    </div>
  )
  return (
    <div className="rs-tasks" style={{ padding: '0 max(5vw, 16px) 48px' }}>
      <div className="filters">
        {seg([['all', 'All'], ['ready', 'Ready now'], ['waiting', 'Waiting']], ready, 'ready', 'Status')}
        {streams.length > 0 && seg([['', 'All streams'], ...streams.map((s) => [s, s] as [string, string])], stream, 'stream', 'Workstream')}
        <a className="fbtn" aria-current={critical} href={qs(sp, { critical: critical ? undefined : '1', task: undefined })}>Critical path only</a>
        <form method="get" style={{ display: 'contents' }}>
          <input type="hidden" name="tab" value="tasks" />
          <input type="search" name="q" className="search" placeholder="Search tasks, steps, codes" aria-label="Search tasks" defaultValue={one(sp.q) ?? ''} />
        </form>
      </div>
      <p className="count">Showing {shown.length} of {project.tasks.length} tasks</p>
      {shown.length === 0 && <p className="empty">No tasks match these filters.</p>}
      {phases.map((ph) => {
        const all = project.tasks.filter((t) => t.phaseId === ph.id)
        const list = shown.filter((t) => t.phaseId === ph.id)
        if (list.length === 0) return null
        const prog = projectProgress(all)
        const art = safeArt(ph.art)
        return (
          <section className="phase" key={ph.id}>
            <div className="ph" style={art ? undefined : { gridTemplateColumns: '1fr' }}>
              {art && <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: art }} />}
              <div>
                <h3>{ph.name}</h3>
                {ph.week && <p className="when">{ph.week}</p>}
                {ph.lede && <p>{ph.lede}</p>}
                {ph.gateCode && <p className="gate">Gate <b>{ph.gateCode}</b></p>}
                <div className="mini"><span>{prog.done} / {prog.total}</span><div className="bar"><i style={{ width: `${prog.percent}%` }} /></div></div>
              </div>
            </div>
            {cards(list)}
          </section>
        )
      })}
      {orphan.length > 0 && <section className="phase">{cards(orphan)}</section>}
    </div>
  )
}
