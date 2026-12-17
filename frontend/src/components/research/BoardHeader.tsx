'use client'
import type { ProjectDetail } from '@/lib/research/types'
import { safeArt } from '@/lib/research/safeArt'
import { projectProgress } from '@/lib/research/derive'

export default function BoardHeader({ project }: { project: ProjectDetail }) {
  const s = project.stats
  const { done, total, percent } = projectProgress(project.tasks)
  const art = safeArt(project.phases.find((p) => p.art)?.art ?? null)
  const dl = s.daysToDeadline
  return (
    <header className="board-head">
      <h1 style={{ fontSize: 28, fontWeight: 600 }}>{project.name}</h1>
      {project.summary && <p className="rs-muted">{project.summary}</p>}
      {art && <div className="phase-art" dangerouslySetInnerHTML={{ __html: art }} />}
      <div className="stats">
        <div className="stat"><b>{done} / {total}</b><span>tasks done</span></div>
        <div className="stat"><b>Week {s.currentWeek} of {s.totalWeeks}</b><span>current week</span></div>
        <div className="stat"><b>{s.nextGate ?? '-'}</b><span>next gate</span></div>
        <div className="stat"><b>{dl == null ? '-' : dl}</b><span>{project.deadlineLabel ? `days to ${project.deadlineLabel}` : 'days to deadline'}</span></div>
      </div>
      <div className="prog"><div className="bar"><i style={{ width: `${percent}%` }} /></div><span>{percent}%</span></div>
    </header>
  )
}
