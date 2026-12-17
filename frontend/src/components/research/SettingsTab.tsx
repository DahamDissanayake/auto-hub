'use client'
import type { ProjectDetail } from '@/lib/research/types'
import DetailsSection from './DetailsSection'
import ResourcesSection from './ResourcesSection'
import DomainsSection from './DomainsSection'
import { VisibilitySection, DangerSection } from './VisibilityDangerSections'

export default function SettingsTab({ project }: { project: ProjectDetail }) {
  return (
    <div className="set-tab" key={project.id}>
      <DetailsSection key={project.id} project={project} />
      <ResourcesSection key={project.id} project={project} />
      <DomainsSection key={project.id} project={project} />
      <VisibilitySection key={project.id} project={project} />
      <DangerSection key={project.id} project={project} />
    </div>
  )
}
