import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const replace = vi.fn()
let query = ''
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: replace, replace }),
  useSearchParams: () => new URLSearchParams(query),
  usePathname: () => '/research',
}))
const detail: any = { data: null, err: null }
vi.mock('@/lib/hooks/useResearch', () => ({
  useProject: () => ({ data: detail.data, isLoading: false, isError: !!detail.err, error: detail.err, refetch: vi.fn() }),
}))
import ProjectBoard from './ProjectBoard'
import BoardHeader from './BoardHeader'

const stats = { done: 0, total: 0, currentWeek: 1, totalWeeks: 4, nextGate: null, daysToDeadline: null, effortDone: 0, effortTotal: 0 }
const project: any = {
  id: 'a', name: 'Proj', slug: 'x', summary: '', visibility: 'public', repoUrl: null, stats,
  startDate: null, endDate: null, deadlineLabel: null, deadlineDate: null,
  phases: [], tasks: [], gates: [], decisions: [], suites: [], resources: [], domains: [],
}

describe('BoardHeader', () => {
  it('shows 0 / 0 for a project with no tasks', () => {
    render(<BoardHeader project={project} />)
    expect(screen.getByText('0 / 0')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('NaN')
  })
})

describe('ProjectBoard refresh errors', () => {
  beforeEach(() => { query = ''; detail.data = project; detail.err = null })
  it('keeps the stale board with a status banner when refetch fails', () => {
    detail.err = new Error('net')
    render(<ProjectBoard projectId="a" />)
    expect(screen.getByRole('status')).toHaveTextContent('Could not refresh. Showing last loaded data.')
    expect(screen.getByRole('tab', { name: 'Tasks' })).toBeInTheDocument()
  })
  it('shows the full error screen only when there is no project', () => {
    detail.data = null; detail.err = new Error('net')
    render(<ProjectBoard projectId="a" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load project')
    expect(screen.queryByRole('tab', { name: 'Tasks' })).toBeNull()
  })
})

describe('ProjectBoard', () => {
  beforeEach(() => { replace.mockClear(); query = ''; detail.data = project; detail.err = null })
  it('renders the five tabs plus Settings and switches panel on click', () => {
    render(<ProjectBoard projectId="a" />)
    for (const n of ['Timeline', 'Tasks', 'Gates', 'Decisions', 'Test suites', 'Settings'])
      expect(screen.getByRole('tab', { name: n })).toBeInTheDocument()
    expect(screen.getByText(/No tasks yet/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Tasks' }))
    expect(replace).toHaveBeenCalledWith(expect.stringContaining('tab=tasks'))
  })
  it('uses ?tab= and falls back to timeline when invalid', () => {
    query = 'tab=gates'
    const { unmount } = render(<ProjectBoard projectId="a" />)
    expect(screen.getByText(/No gates defined/)).toBeInTheDocument()
    unmount()
    query = 'tab=bogus'
    render(<ProjectBoard projectId="a" />)
    expect(screen.getByText(/No tasks yet/)).toBeInTheDocument()
  })
  it('distinguishes 404 from other load errors', () => {
    detail.data = undefined; detail.err = { response: { status: 404 } }
    const { unmount } = render(<ProjectBoard projectId="a" />)
    expect(screen.getByText('Project not found')).toBeInTheDocument()
    unmount()
    detail.err = { response: { status: 500 } }
    render(<ProjectBoard projectId="a" />)
    expect(screen.getByText(/Could not load project/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
  it('removes a stale ?task= from the URL but keeps other params', () => {
    query = 'tab=gates&task=NOPE'
    render(<ProjectBoard projectId="a" />)
    expect(replace).toHaveBeenCalledWith('/research?tab=gates')
  })
})
