'use client'
import type { ProjectDetail } from '@/lib/research/types'
import DetailsSection from './DetailsSection'
import ResourcesSection from './ResourcesSection'
import DomainsSection from './DomainsSection'
import { VisibilitySection, DangerSection } from './VisibilityDangerSections'

export default function SettingsTab({ project }: { project: ProjectDetail }) {
  return (
    <div className="set-tab" key={project.id}>
      <DetailsSection project={project} />
      <ResourcesSection project={project} />
      <DomainsSection project={project} />
      <VisibilitySection project={project} />
      <DangerSection project={project} />
    </div>
  )
}
