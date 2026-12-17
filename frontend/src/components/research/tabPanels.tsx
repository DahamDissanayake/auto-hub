import GatesTab from './GatesTab'
import DecisionsTab from './DecisionsTab'
import SuitesTab from './SuitesTab'
import type { ReactNode } from 'react'
import type { ProjectDetail } from '@/lib/research/types'
import TimelineTab from './TimelineTab'
import SettingsTab from './SettingsTab'
import TasksTab from './TasksTab'

export type TabId = 'timeline' | 'tasks' | 'gates' | 'decisions' | 'suites' | 'settings'
export const TAB_LABELS: Record<TabId, string> = {
  timeline: 'Timeline', tasks: 'Tasks', gates: 'Gates', decisions: 'Decisions', suites: 'Test suites', settings: 'Settings',
}

export function TabPlaceholder({ name }: { name: string }) {
  return <div data-testid="tab-placeholder" className="rs-muted p-6">{name} - coming soon</div>
}

type Panel = (p: { project: ProjectDetail }) => ReactNode
// One line per tab: later tasks replace only their own line.
export const TAB_PANELS: Record<TabId, Panel> = {
  timeline: (p) => <TimelineTab {...p} />,
  tasks: (p) => <TasksTab project={p.project} />,
  gates: (p) => <GatesTab project={p.project} />,
  decisions: (p) => <DecisionsTab project={p.project} />,
  suites: (p) => <SuitesTab project={p.project} />,
  settings: (p) => <SettingsTab project={p.project} />,
}
