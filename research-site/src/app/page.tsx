import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { fetchByHost, fetchThread } from '@/lib/backend'
import { resolveHost } from '@/lib/host'
import BoardHeader from '@/components/BoardHeader'
import Tabs, { TAB_IDS, type TabId } from '@/components/Tabs'
import TimelineTab from '@/components/TimelineTab'
import TasksTab from '@/components/TasksTab'
import GatesTab from '@/components/GatesTab'
import DecisionsTab from '@/components/DecisionsTab'
import SuitesTab from '@/components/SuitesTab'
import TaskDrawer from '@/components/TaskDrawer'
import { one, qs, type SP } from '@/components/links'

export const revalidate = 30

export default async function Page({ searchParams }: { searchParams: SP }) {
  const host = resolveHost(headers())
  const project = host ? await fetchByHost(host) : null
  if (!project) notFound()

  const raw = one(searchParams.tab)
  const tab: TabId = TAB_IDS.includes(raw as TabId) ? (raw as TabId) : 'timeline'
  const sp: SP = { ...searchParams, tab }
  const code = one(searchParams.task)
  const task = code ? project.tasks.find((t) => t.code === code) : undefined
  const thread = task ? await fetchThread(task.id) : []

  return (
    <div>
      <BoardHeader project={project} />
      <Tabs active={tab} sp={searchParams} />
      <div role="tabpanel" id="rs-tabpanel" aria-labelledby={`rs-tab-${tab}`}>
        {tab === 'timeline' && <TimelineTab project={project} sp={sp} />}
        {tab === 'tasks' && <TasksTab project={project} sp={sp} />}
        {tab === 'gates' && <GatesTab project={project} sp={sp} />}
        {tab === 'decisions' && <DecisionsTab project={project} sp={sp} />}
        {tab === 'suites' && <SuitesTab project={project} />}
      </div>
      {task && <TaskDrawer task={task} project={project} thread={thread} closeHref={qs(sp, { task: undefined })} />}
    </div>
  )
}
