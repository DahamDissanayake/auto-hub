'use client'
import { useState } from 'react'
import type { ProjectDetail, ResearchSuite } from '@/lib/research/types'
import EditDrawer from './EditDrawer'
import SuiteForm from './forms/SuiteForm'

export default function SuitesTab({ project }: { project: ProjectDetail }) {
  const [edit, setEdit] = useState<{ suite?: ResearchSuite } | null>(null)
  const drawer = edit && (
    <EditDrawer title={edit.suite ? `Edit ${edit.suite.code}` : 'Add test suite'} onClose={() => setEdit(null)}>
      <SuiteForm key={edit.suite?.id ?? 'new'} project={project} suite={edit.suite} onDone={() => setEdit(null)} />
    </EditDrawer>
  )
  const bar = <div className="ef-bar"><button type="button" className="ef-btn" onClick={() => setEdit({})}>Add test suite</button></div>
  if (project.suites.length === 0) return <><div className="rs-muted p-6">No test suites defined yet.</div>{bar}{drawer}</>
  return (
    <>
      {bar}
      <div className="sus">
        {project.suites.map((s) => (
          <div key={s.id} className="sc">
            <h3><b>{s.code}</b>{s.title}</h3>
            <dl>
              <dt>Covers</dt><dd>{s.covers}</dd>
              <dt>How measured</dt><dd>{s.measured}</dd>
              <dt>Pass line</dt><dd>{s.passLine}</dd>
              <dt>When it runs</dt><dd>{s.runs}</dd>
            </dl>
            <button type="button" className="ef-btn" aria-label={`Edit ${s.code}`} onClick={() => setEdit({ suite: s })}>Edit</button>
          </div>
        ))}
      </div>
      {drawer}
    </>
  )
}
