'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useProject } from '@/lib/hooks/useResearch'
import BoardHeader from './BoardHeader'
import Tabs, { TAB_IDS } from './Tabs'
import { TAB_PANELS, type TabId } from './tabPanels'

export default function ProjectBoard({ projectId }: { projectId: string }) {
  const router = useRouter()
  const params = useSearchParams()
  const pathname = usePathname() ?? '/research'
  const { data: project, isLoading } = useProject(projectId)
  const raw = params.get('tab')
  const tab: TabId = TAB_IDS.includes(raw as TabId) ? (raw as TabId) : 'timeline'

  const setTab = (t: TabId) => {
    const q = new URLSearchParams(params.toString())
    q.set('tab', t)
    router.replace(`${pathname}?${q.toString()}`)
  }

  if (isLoading || !project) return <div className="rs-muted p-6">{isLoading ? 'Loading...' : 'Project not found'}</div>
  const Panel = TAB_PANELS[tab]
  return (
    <div>
      <BoardHeader project={project} />
      <Tabs active={tab} onChange={setTab} />
      <div role="tabpanel"><Panel project={project} /></div>
    </div>
  )
}
