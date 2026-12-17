import type { PublicProject } from '@/lib/backend'
import { safeArt } from '@/lib/safeArt'
import { projectProgress } from '@/lib/derive'

const httpOnly = (u: string) => /^https?:\/\//i.test(u)

export default function BoardHeader({ project }: { project: PublicProject }) {
  const s = project.stats
  const { done, total, percent } = projectProgress(project.tasks)
  const art = safeArt(project.phases.find((p) => p.art)?.art ?? null)
  const dl = s.daysToDeadline
  return (
    <header className="board-head">
      <h1 style={{ fontSize: 28, fontWeight: 600 }}>{project.name}</h1>
      {project.summary && <p className="rs-muted">{project.summary}</p>}
      {(project.repoUrl || project.resources.length > 0) && (
        <div className="res">
          {project.repoUrl && httpOnly(project.repoUrl) && <a href={project.repoUrl} target="_blank" rel="noopener noreferrer nofollow">Repository</a>}
          {project.resources.filter((r) => httpOnly(r.url)).map((r) => (
            <a key={r.id} href={r.url} target="_blank" rel="noopener noreferrer nofollow">{r.label}</a>
          ))}
        </div>
      )}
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
