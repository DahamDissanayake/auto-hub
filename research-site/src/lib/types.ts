export interface ResearchStats {
  done: number; total: number; currentWeek: number; totalWeeks: number
  nextGate: string | null; daysToDeadline: number | null; effortDone: number; effortTotal: number
}
export interface ProjectSummary {
  id: string; name: string; slug: string; summary: string
  visibility: 'public' | 'hidden'; repoUrl: string | null; stats: ResearchStats
}
export interface ResearchPhase {
  id: string; projectId: string; position: number; name: string; week: string | null
  lede: string; gateCode: string | null; art: string | null
}
export interface ResearchTask {
  id: string; projectId: string; phaseId: string | null; code: string; title: string
  workstream: string | null; dependsOn: string[]; weekStart: number | null; weekEnd: number | null
  effortDays: number | null; critical: boolean; twoPerson: boolean; steps: string[]
  tests: string; doneWhen: string; gateCode: string | null; decisionCodes: string[]
  suiteCodes: string[]; done: boolean; doneAt: string | null
}
export interface ResearchGate {
  id: string; projectId: string; code: string; name: string; date: string | null
  passCriteria: string; fallback: string; taskCodes: string[]
}
export interface ResearchDecision {
  id: string; projectId: string; code: string; title: string; options: string[]
  measure: string; pickRule: string; taskCodes: string[]; chosen: string | null; notes: string
}
export interface ResearchSuite {
  id: string; projectId: string; code: string; title: string; covers: string
  measured: string; passLine: string; runs: string
}
export interface ResearchResource { id: string; projectId: string; label: string; url: string; position: number }
export interface ResearchDomain { id: string; projectId: string; hostname: string }
export interface EntryImage { id: string; mimeType: string; size: number; position: number }
export interface ThreadEntry {
  id: string; taskId: string; body: string; hidden: boolean
  createdAt: string; editedAt: string | null; images: EntryImage[]
}
export interface ProjectDetail extends ProjectSummary {
  startDate: string | null; endDate: string | null
  deadlineLabel: string | null; deadlineDate: string | null
  phases: ResearchPhase[]; tasks: ResearchTask[]; gates: ResearchGate[]
  decisions: ResearchDecision[]; suites: ResearchSuite[]
  resources: ResearchResource[]; domains: ResearchDomain[]
}
export type GateState = 'passed' | 'next' | 'waiting'

export interface ProjectInput {
  name: string; summary?: string; startDate?: string; endDate?: string | null
  deadlineLabel?: string | null; deadlineDate?: string | null; repoUrl?: string | null
  visibility?: 'public' | 'hidden'
}
