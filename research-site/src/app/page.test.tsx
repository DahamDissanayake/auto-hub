import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { render, screen } from '@testing-library/react'

vi.mock('next/headers', () => ({ headers: () => new Headers({ host: 'x.test' }) }))
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NEXT_NOT_FOUND') } }))
const fetchByHost = vi.fn(); const fetchThread = vi.fn()
vi.mock('@/lib/backend', () => ({ fetchByHost: (h: string) => fetchByHost(h), fetchThread: (id: string) => fetchThread(id) }))

import Page from './page'
import NotFound from './not-found'
import TaskCard from '@/components/TaskCard'

beforeEach(() => { fetchByHost.mockReset(); fetchThread.mockReset() })
afterEach(() => { vi.unstubAllEnvs() })

describe('page', () => {
  it('calls notFound when the backend has nothing', async () => {
    fetchByHost.mockResolvedValue(null)
    await expect(Page({ searchParams: {} })).rejects.toThrow('NEXT_NOT_FOUND')
    expect(fetchByHost).toHaveBeenCalledWith('x.test')
  })
  it('not-found page says Nothing here', () => {
    render(<NotFound />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })
  it('renders the board read-only with no Settings tab', async () => {
    fetchByHost.mockResolvedValue({
      name: 'Proj', summary: '', repoUrl: null, startDate: null, endDate: null, deadlineLabel: null, deadlineDate: null,
      stats: { done: 0, total: 0, currentWeek: 1, totalWeeks: 0, nextGate: null, daysToDeadline: null },
      phases: [], tasks: [], gates: [], decisions: [], suites: [], resources: [],
    })
    render(await Page({ searchParams: {} }))
    expect(screen.getByText('Proj')).toBeInTheDocument()
    expect(screen.queryByText('Settings')).toBeNull()
    expect(screen.getByRole('tab', { name: 'Test suites' })).toHaveAttribute('href', '?tab=suites')
  })
})

describe('secrecy', () => {
  it('site key never appears in rendered HTML', async () => {
    vi.stubEnv('RESEARCH_SITE_KEY', 'sekret-key')
    fetchByHost.mockResolvedValue({ name: 'Proj', summary: '', repoUrl: 'https://r.example', startDate: null, endDate: null, deadlineLabel: null, deadlineDate: null,
      stats: { done: 0, total: 0, currentWeek: 1, totalWeeks: 0, nextGate: null, daysToDeadline: null },
      phases: [], tasks: [], gates: [], decisions: [], suites: [], resources: [] })
    const html = renderToStaticMarkup(await Page({ searchParams: {} }))
    expect(html).not.toContain('sekret-key'); expect(html).toContain('nofollow')
  })
})

describe('TaskCard read-only', () => {
  it('has no tick control or buttons', () => {
    const task: any = { id: 'i1', code: 'T1', title: 'Title', weekStart: 2, weekEnd: 3, critical: true, gateCode: 'G1', done: false, dependsOn: [], steps: [] }
    const { container } = render(<TaskCard task={task} ready waitingOn={[]} href="?task=T1" />)
    expect(container.querySelector('button')).toBeNull()
    expect(container.querySelector('.tick')).toBeNull()
    expect(screen.getByRole('link', { name: /open T1/i })).toHaveAttribute('href', '?task=T1')
  })
})
