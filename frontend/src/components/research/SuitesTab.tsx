'use client'
import type { ProjectDetail } from '@/lib/research/types'

export default function SuitesTab({ project }: { project: ProjectDetail }) {
  if (project.suites.length === 0) return <div className="rs-muted p-6">No test suites defined yet.</div>
  return (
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
        </div>
      ))}
    </div>
  )
}
