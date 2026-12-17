import type { PublicProject } from '@/lib/backend'
import { gateState } from '@/lib/derive'
import TaskLinks from './TaskLinks'
import type { SP } from './links'

const LABEL = { passed: 'Passed', next: 'Next gate', waiting: 'Waiting' } as const

export default function GatesTab({ project, sp }: { project: PublicProject; sp: SP }) {
  const gates = [...project.gates].sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.code.localeCompare(b.code))
  if (gates.length === 0) return <div className="rs-muted p-6">No gates defined yet.</div>
  const st = gateState(gates, project.tasks)
  return (
    <div className="gates">
      {gates.map((g) => {
        const s = st[g.code]
        return (
          <div key={g.id} className={`gcard${s === 'passed' ? ' ok' : s === 'next' ? ' nx' : ''}`} data-state={s}>
            <div className="gh"><b>{g.code}</b><strong>{g.name}</strong><span>{g.date ?? ''}</span></div>
            <div className="gst">{LABEL[s]}</div>
            <p>{g.passCriteria}</p>
            {g.fallback && <p className="fb">If it fails: {g.fallback}</p>}
            <TaskLinks codes={g.taskCodes} tasks={project.tasks} sp={sp} />
          </div>
        )
      })}
    </div>
  )
}
