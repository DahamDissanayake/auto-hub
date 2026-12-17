'use client'
import { useEffect, type ReactNode } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import { deriveReady } from '@/lib/research/derive'
import type { ProjectDetail, ResearchTask } from '@/lib/research/types'
import { Tick, weekRange } from './TaskCard'

interface Props { task: ResearchTask; project?: ProjectDetail; onClose: () => void; children?: ReactNode }

function Body({ task, onClose, onToggle, ready, children }: { task: ResearchTask; onClose: () => void; onToggle?: () => void; ready?: boolean; children?: ReactNode }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <>
      <div className="scrim on" data-testid="scrim" onClick={onClose} />
      <aside className="drawer on" role="dialog" aria-modal="true" aria-labelledby="d-title">
        <div className="dtop">
          {onToggle && <Tick task={task} onToggle={onToggle} />}
          <span className="cid rs-mono">{task.code}</span>
          <span className="cwk">{weekRange(task)}</span>
          <button type="button" className="x" aria-label="Close" onClick={onClose}>&times;</button>
        </div>
        <h2 id="d-title">{task.title}</h2>
        <div className="chips">
          {task.critical && <span className="chip cr">Critical path</span>}
          {task.gateCode && <span className="chip gt">{task.gateCode}</span>}
          {ready && <span className="chip">Ready now</span>}
        </div>
        {task.steps.length > 0 && (
          <>
            <h4>Steps</h4>
            <ol className="dsteps">{task.steps.map((s, i) => <li key={i} className="srow"><span>{s}</span></li>)}</ol>
          </>
        )}
        {task.tests && (<><h4>Tests</h4><div className="dx">{task.tests}</div></>)}
        {task.doneWhen && (<><h4>Done when</h4><div className="dx">{task.doneWhen}</div></>)}
        {/* thread slot */}
        {children}
      </aside>
    </>
  )
}

/** Standalone presentation when no project is given (tests); with project, adds the toggle. */
export default function TaskDrawer({ task, project, onClose, children }: Props) {
  if (!project) return <Body task={task} onClose={onClose}>{children}</Body>
  return <WithActions task={task} project={project} onClose={onClose}>{children}</WithActions>
}

function WithActions({ task, project, onClose, children }: Required<Pick<Props, 'project'>> & Props) {
  const { setDone } = useResearchActions()
  return (
    <Body task={task} onClose={onClose} ready={deriveReady(task, project.tasks)}
      onToggle={() => setDone.mutate({ id: task.id, done: !task.done })}>{children}</Body>
  )
}
