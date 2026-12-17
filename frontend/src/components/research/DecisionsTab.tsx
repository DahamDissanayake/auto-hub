'use client'
import { useState } from 'react'
import type { ProjectDetail, ResearchDecision } from '@/lib/research/types'
import { useResearchActions } from '@/lib/hooks/useResearch'
import EditDrawer from './EditDrawer'
import DecisionForm from './forms/DecisionForm'
import TaskLinks from './TaskLinks'

function Card({ d, project, onEdit }: { d: ResearchDecision; project: ProjectDetail; onEdit: () => void }) {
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
      <button type="button" className="ef-btn" aria-label={`Edit ${d.code}`} onClick={onEdit}>Edit</button>
      <textarea className="note" aria-label={`Result notes for ${d.title}`} placeholder="Result: numbers and why"
        defaultValue={d.notes} key={d.notes}
        onBlur={(e) => { if (e.target.value !== d.notes) setChoice.mutate({ id: d.id, chosen: d.chosen, notes: e.target.value }) }} />
    </div>
  )
}

export default function DecisionsTab({ project }: { project: ProjectDetail }) {
  const [edit, setEdit] = useState<{ decision?: ResearchDecision } | null>(null)
  const drawer = edit && (
    <EditDrawer title={edit.decision ? `Edit ${edit.decision.code}` : 'Add decision'} onClose={() => setEdit(null)}>
      <DecisionForm key={edit.decision?.id ?? 'new'} project={project} decision={edit.decision} onDone={() => setEdit(null)} />
    </EditDrawer>
  )
  const bar = <div className="ef-bar"><button type="button" className="ef-btn" onClick={() => setEdit({})}>Add decision</button></div>
  if (project.decisions.length === 0) return <><div className="rs-muted p-6">No decisions defined yet.</div>{bar}{drawer}</>
  return <>{bar}<div className="xs">{project.decisions.map((d) => <Card key={d.id} d={d} project={project} onEdit={() => setEdit({ decision: d })} />)}</div>{drawer}</>
}
