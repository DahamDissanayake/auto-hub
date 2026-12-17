'use client'
import { useCallback, useEffect } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useProject } from '@/lib/hooks/useResearch'
import BoardHeader from './BoardHeader'
import Tabs, { TAB_IDS } from './Tabs'
import TaskDrawer from './TaskDrawer'
import { TAB_PANELS, type TabId } from './tabPanels'

export default function ProjectBoard({ projectId }: { projectId: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const pathname = usePathname() ?? '/research'
  const { data: project, isLoading, isError, error, refetch } = useProject(projectId)
  const raw = params.get('tab')
  const tab: TabId = TAB_IDS.includes(raw as TabId) ? (raw as TabId) : 'timeline'

  const setTab = (t: TabId) => {
    const q = new URLSearchParams(params.toString())
    q.set('tab', t)
    router.replace(`${pathname}?${q.toString()}`)
  }

  const taskParam = params.get('task')
  const closeDrawer = useCallback(() => {
    const q = new URLSearchParams(params.toString())
    q.delete('task')
    const qs = q.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname)
  }, [params, pathname, router])
  const stale = !!project && !!taskParam && !project.tasks.some((t) => t.code === taskParam)
  useEffect(() => { if (stale) closeDrawer() }, [stale, closeDrawer])

  if (isLoading) return <div className="rs-muted p-6">Loading...</div>
  if (!project) {
    if ((error as any)?.response?.status === 404) return <div role="alert" className="rs-muted p-6">Project not found</div>
    return (
      <div role="alert" className="rs-muted p-6">
        Could not load project <button className="rs-acc" onClick={() => refetch()}>Retry</button>
      </div>
    )
  }
  const Panel = TAB_PANELS[tab]
  const openCode = params.get('task')
  const openTask = openCode ? project.tasks.find((t) => t.code === openCode) : undefined
  return (
    <div>
      {isError && <div role="status" className="rs-muted p-2">Could not refresh. Showing last loaded data.</div>}
      <BoardHeader project={project} />
      <Tabs active={tab} onChange={setTab} />
      <div role="tabpanel" id="rs-tabpanel" aria-labelledby={`rs-tab-${tab}`}><Panel project={project} /></div>
      {openTask && <TaskDrawer project={project} task={openTask} onClose={closeDrawer}>{/* thread slot (Task 11) */}</TaskDrawer>}
    </div>
  )
}
