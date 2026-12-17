import type { ResearchTask } from '@/lib/types'

export function weekRange(t: Pick<ResearchTask, 'weekStart' | 'weekEnd'>): string {
  if (t.weekStart == null) return ''
  return t.weekEnd != null && t.weekEnd !== t.weekStart ? `W${t.weekStart}-${t.weekEnd}` : `W${t.weekStart}`
}

/** Read-only done indicator (not interactive). */
export function DoneMark({ done, label }: { done: boolean; label: string }) {
  return (
    <span className={`ro-tick${done ? ' on' : ''}`} role="img" aria-label={label}>
      {done && <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#000" strokeWidth="2" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" /></svg>}
    </span>
  )
}

export default function TaskCard({ task, ready, waitingOn, href }: { task: ResearchTask; ready: boolean; waitingOn: string[]; href: string }) {
  return (
    <div className={`card${task.done ? ' dn' : ''}`} data-ready={ready}>
      <div className="ctop">
        <DoneMark done={task.done} label={task.done ? 'Done' : 'Not done'} />
        <span className="cid rs-mono">{task.code}</span>
        <span className="cwk">{weekRange(task)}</span>
      </div>
      <h4 className="ttl">{task.title}</h4>
      {(task.critical || task.gateCode) && (
        <div className="chips">
          {task.critical && <span className="chip cr">Critical path</span>}
          {task.gateCode && <span className="chip gt">{task.gateCode}</span>}
        </div>
      )}
      {!task.done && waitingOn.length > 0 && <div className="cst">Waiting on <b>{waitingOn.join(', ')}</b></div>}
      <a className="more" href={href} aria-label={`Open ${task.code}`}>Open</a>
    </div>
  )
}
