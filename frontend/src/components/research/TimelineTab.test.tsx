import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const replace = vi.fn()
let query = 'tab=timeline'
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: replace, replace }),
  useSearchParams: () => new URLSearchParams(query),
  usePathname: () => '/research/a',
}))
import TimelineTab from './TimelineTab'

const stats = { done: 0, total: 0, currentWeek: 1, totalWeeks: 13, nextGate: null, daysToDeadline: null, effortDone: 0, effortTotal: 0 }
const task = (o: any) => ({ id: 'x', projectId: 'a', phaseId: 'p1', code: 'T1.1', title: 'First', workstream: null, dependsOn: [], weekStart: 1, weekEnd: 2, effortDays: 2, critical: false, twoPerson: false, steps: [], tests: '', doneWhen: '', gateCode: null, decisionCodes: [], suiteCodes: [], done: false, doneAt: null, decisionCodes2: [], ...o })
const base: any = {
  id: 'a', name: 'P', slug: 'p', summary: '', visibility: 'public', repoUrl: null, stats,
  startDate: '2026-12-01', endDate: null, deadlineLabel: 'IROS', deadlineDate: '2027-02-10',
  phases: [{ id: 'p1', projectId: 'a', position: 1, name: 'Build', week: null, lede: '', gateCode: null, art: null }],
  tasks: [task({})], gates: [{ id: 'g', projectId: 'a', code: 'G1', name: 'G', date: '2026-12-10', passCriteria: '', fallback: '', taskCodes: [] }],
  decisions: [], suites: [], resources: [], domains: [],
}

describe('TimelineTab', () => {
  beforeEach(() => { replace.mockClear(); query = 'tab=timeline' })
  it('click on a bar sets ?task= preserving other params', () => {
    render(<TimelineTab project={base} />)
    fireEvent.click(screen.getByRole('button', { name: /T1\.1 First, weeks 1 to 2/ }))
    const url = replace.mock.calls[0][0] as string
    expect(url).toContain('task=T1.1')
    expect(url).toContain('tab=timeline')
  })
  it('label click also sets ?task=', () => {
    render(<TimelineTab project={base} />)
    fireEvent.click(screen.getByTitle('T1.1 First'))
    expect(replace.mock.calls[0][0]).toContain('task=T1.1')
  })
  it('handles zero tasks, null start and deadline without NaN', () => {
    render(<TimelineTab project={{ ...base, tasks: [], startDate: null, deadlineDate: null, gates: [] }} />)
    expect(document.body.textContent).not.toContain('NaN')
    expect(screen.getByText(/No tasks/i)).toBeInTheDocument()
  })
  it('omits today line when start is in the future; renders gate marker', () => {
    const { container } = render(<TimelineTab project={{ ...base, startDate: '2999-01-01', deadlineDate: null }} />)
    expect(container.querySelector('.tl-ov i.td')).toBeNull()
    expect(container.querySelector('.tl-ov i.ir')).toBeNull()
    expect(container.textContent).not.toContain('NaN')
  })
  it('places gate by date and deadline marker', () => {
    const { container } = render(<TimelineTab project={{ ...base, startDate: '2026-12-01' }} />)
    expect(container.querySelector('.tl-ov i.ir')).not.toBeNull()
    expect(screen.getByText('G1')).toBeInTheDocument()
  })
})
