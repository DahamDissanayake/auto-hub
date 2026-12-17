import { deriveReady } from '@/lib/derive'
import type { PublicProject, PublicEntry } from '@/lib/backend'
import type { ResearchTask } from '@/lib/types'
import { DoneMark, weekRange } from './TaskCard'

export default function TaskDrawer({ task, project, closeHref, thread }: {
  task: ResearchTask; project: PublicProject; closeHref: string; thread: PublicEntry[]
}) {
  const ready = deriveReady(task, project.tasks)
  return (
    <>
      <a className="scrim on" href={closeHref} aria-label="Close" data-testid="scrim" />
      <aside className="drawer on" role="dialog" aria-labelledby="d-title">
        <div className="dtop">
          <DoneMark done={task.done} label={task.done ? 'Done' : 'Not done'} />
          <span className="cid rs-mono">{task.code}</span>
          <span className="cwk">{weekRange(task)}</span>
          <a className="x" aria-label="Close" href={closeHref}>&times;</a>
        </div>
        <h2 id="d-title">{task.title}</h2>
        <div className="chips">
          {task.critical && <span className="chip cr">Critical path</span>}
          {task.gateCode && <span className="chip gt">{task.gateCode}</span>}
          {ready && <span className="chip">Ready now</span>}
        </div>
        {task.steps.length > 0 && (<><h4>Steps</h4><ol className="dsteps">{task.steps.map((s, i) => <li key={i} className="srow"><span>{s}</span></li>)}</ol></>)}
        {task.tests && (<><h4>Tests</h4><div className="dx">{task.tests}</div></>)}
        {task.doneWhen && (<><h4>Done when</h4><div className="dx">{task.doneWhen}</div></>)}
        {thread.length > 0 && (
          <>
            <h4>Notes</h4>
            <div className="thread">
              {thread.map((e) => (
                <div className="te" key={e.id}>
                  <time dateTime={e.createdAt}>{e.createdAt.slice(0, 10)}{e.editedAt ? ' (edited)' : ''}</time>
                  {e.body && <p>{e.body}</p>}
                  {e.images.filter((i) => /^image\//.test(i.mimeType)).map((i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i.id} src={`/img/${i.id}`} alt="" loading="lazy" />
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </aside>
    </>
  )
}
