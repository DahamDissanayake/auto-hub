import type { PublicProject } from '@/lib/backend'
import TaskLinks from './TaskLinks'
import type { SP } from './links'

export default function DecisionsTab({ project, sp }: { project: PublicProject; sp: SP }) {
  if (project.decisions.length === 0) return <div className="rs-muted p-6">No decisions defined yet.</div>
  return (
    <div className="xs">
      {project.decisions.map((d) => (
        <div className="xc" key={d.id}>
          <div className="xh"><b>{d.code}</b><h3>{d.title}</h3></div>
          <div className="opts">
            {d.options.map((o) => <span key={o} className={`opt${d.chosen === o ? ' on' : ''}`} aria-current={d.chosen === o}>{o}</span>)}
          </div>
          <dl>
            <dt>How to compare</dt><dd>{d.measure}</dd>
            <dt>Pick rule</dt><dd>{d.pickRule}</dd>
            <dt>Decided in</dt><dd><TaskLinks codes={d.taskCodes} tasks={project.tasks} sp={sp} /></dd>
            {d.notes && (<><dt>Result</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{d.notes}</dd></>)}
          </dl>
        </div>
      ))}
    </div>
  )
}
