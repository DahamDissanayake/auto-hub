'use client'
import './research.css'
import { useRouter, useSearchParams } from 'next/navigation'
import ProjectList from './ProjectList'
import ProjectBoard from './ProjectBoard'

export default function ResearchApp() {
  const router = useRouter()
  const params = useSearchParams()
  const projectId = params.get('project')
  return (
    <div className="rs">
      {projectId ? (
        <>
          <button className="rs-muted px-6 pt-4" onClick={() => router.push('/research')}>&larr; All projects</button>
          <ProjectBoard projectId={projectId} />
        </>
      ) : (
        <ProjectList onOpen={(id) => router.push(`/research?project=${id}`)} />
      )}
    </div>
  )
}
