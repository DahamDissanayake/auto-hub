'use client'
import type { ProjectDetail, ResearchDecision } from '@/lib/research/types'
import { useResearchActions } from '@/lib/hooks/useResearch'
import TaskLinks from './TaskLinks'

function Card({ d, project }: { d: ResearchDecision; project: ProjectDetail }) {
  const { setChoice } = useResearchActions()
  return (
    <div className="xc">
      <div className="xh"><b>{d.code}</b><h3>{d.title}</h3></div>
      <div className="opts">
        {d.options.map((o) => (
          <button key={o} type="button" className="opt" aria-pressed={d.chosen === o}
            onClick={() => setChoice.mutate({ id: d.id, chosen: d.chosen === o ? null : o, notes: d.notes })}>{o}</button>
        ))}
      </div>
      <dl>
        <dt>How to compare</dt><dd>{d.measure}</dd>
        <dt>Pick rule</dt><dd>{d.pickRule}</dd>
        <dt>Decided in</dt><dd><TaskLinks codes={d.taskCodes} tasks={project.tasks} /></dd>
      </dl>
      <textarea className="note" aria-label={`Result notes for ${d.title}`} placeholder="Result: numbers and why"
        defaultValue={d.notes} key={d.notes}
        onBlur={(e) => { if (e.target.value !== d.notes) setChoice.mutate({ id: d.id, chosen: d.chosen, notes: e.target.value }) }} />
    </div>
  )
}

export default function DecisionsTab({ project }: { project: ProjectDetail }) {
  if (project.decisions.length === 0) return <div className="rs-muted p-6">No decisions defined yet.</div>
  return <div className="xs">{project.decisions.map((d) => <Card key={d.id} d={d} project={project} />)}</div>
}
