'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import { deriveReady } from '@/lib/research/derive'
import type { ProjectDetail, ResearchTask } from '@/lib/research/types'
import Thread from './Thread'
import { Tick, weekRange } from './TaskCard'

interface Props { task: ResearchTask; project?: ProjectDetail; onClose: () => void; children?: ReactNode }

function Body({ task, onClose, onToggle, ready, children }: { task: ResearchTask; onClose: () => void; onToggle?: () => void; ready?: boolean; children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { closeRef.current(); return }
      if (e.key !== 'Tab' || !ref.current) return
      const f = Array.from(ref.current.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter((x) => !(x as HTMLButtonElement).disabled)
      if (f.length === 0) { e.preventDefault(); return }
      const first = f[0], last = f[f.length - 1], cur = document.activeElement
      if (e.shiftKey && (cur === first || cur === ref.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (cur === last || !ref.current.contains(cur))) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', h)
    return () => { document.removeEventListener('keydown', h); prev?.focus?.() }
  }, [])
  return (
    <>
      <div className="scrim on" data-testid="scrim" onClick={onClose} />
      <aside ref={ref} tabIndex={-1} className="drawer on" role="dialog" aria-modal="true" aria-labelledby="d-title">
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
        <Thread key={task.id} taskId={task.id} />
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
