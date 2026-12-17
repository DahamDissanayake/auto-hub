'use client'
import type { ResearchTask } from '@/lib/research/types'

export function weekRange(t: Pick<ResearchTask, 'weekStart' | 'weekEnd'>): string {
  if (t.weekStart == null) return ''
  return t.weekEnd != null && t.weekEnd !== t.weekStart ? `W${t.weekStart}-${t.weekEnd}` : `W${t.weekStart}`
}

export function Tick({ task, onToggle }: { task: Pick<ResearchTask, 'code' | 'done'>; onToggle: () => void }) {
  return (
    <button type="button" className="tick" aria-pressed={task.done}
      aria-label={task.done ? `Mark ${task.code} not done` : `Mark ${task.code} done`} onClick={onToggle}>
      <i><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#000" strokeWidth="2" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" /></svg></i>
    </button>
  )
}

export default function TaskCard({ task, ready, waitingOn, onOpen, onToggle, onEdit }: {
  task: ResearchTask; ready: boolean; waitingOn: string[]; onOpen: () => void; onToggle: () => void; onEdit?: () => void
}) {
  return (
    <div className={`card${task.done ? ' dn' : ''}`} data-ready={ready}>
      <div className="ctop">
        <Tick task={task} onToggle={onToggle} />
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
      {!task.done && waitingOn.length > 0 && (
        <div className="cst">Waiting on <b>{waitingOn.join(', ')}</b></div>
      )}
      <button type="button" className="more" aria-label={`Open ${task.code}`} onClick={onOpen}>Open</button>
      {onEdit && <button type="button" className="ef-btn" aria-label={`Edit ${task.code}`} onClick={onEdit}>Edit</button>}
    </div>
  )
}
