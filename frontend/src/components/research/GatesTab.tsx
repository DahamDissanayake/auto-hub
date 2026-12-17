'use client'
import { useState } from 'react'
import type { ProjectDetail, ResearchGate } from '@/lib/research/types'
import { gateState } from '@/lib/research/derive'
import EditDrawer from './EditDrawer'
import GateForm from './forms/GateForm'
import TaskLinks from './TaskLinks'

const LABEL = { passed: 'Passed', next: 'Next gate', waiting: 'Waiting' } as const

export default function GatesTab({ project }: { project: ProjectDetail }) {
  const [edit, setEdit] = useState<{ gate?: ResearchGate } | null>(null)
  const gates = [...project.gates].sort((a, b) =>
    (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.code.localeCompare(b.code))
  const drawer = edit && (
    <EditDrawer title={edit.gate ? `Edit ${edit.gate.code}` : 'Add gate'} onClose={() => setEdit(null)}>
      <GateForm key={edit.gate?.id ?? 'new'} project={project} gate={edit.gate} onDone={() => setEdit(null)} />
    </EditDrawer>
  )
  const bar = <div className="ef-bar"><button type="button" className="ef-btn" onClick={() => setEdit({})}>Add gate</button></div>
  if (gates.length === 0) return <><div className="rs-muted p-6">No gates defined yet.</div>{bar}{drawer}</>
  const st = gateState(gates, project.tasks)
  return (
    <>
    {bar}
    <div className="gates">
      {gates.map((g) => {
        const s = st[g.code]
        return (
          <div key={g.id} className={`gcard${s === 'passed' ? ' ok' : s === 'next' ? ' nx' : ''}`} data-state={s}>
            <div className="gh"><b>{g.code}</b><strong>{g.name}</strong><span>{g.date ?? ''}</span></div>
            <div className="gst">{LABEL[s]}</div>
            <p>{g.passCriteria}</p>
            {g.fallback && <p className="fb">If it fails: {g.fallback}</p>}
            <TaskLinks codes={g.taskCodes} tasks={project.tasks} />
            <button type="button" className="ef-btn" aria-label={`Edit ${g.code}`} onClick={() => setEdit({ gate: g })}>Edit</button>
          </div>
        )
      })}
    </div>
    {drawer}
    </>
  )
}
