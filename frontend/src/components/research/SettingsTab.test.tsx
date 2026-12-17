import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const replace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  useSearchParams: () => new URLSearchParams('project=a&x=1'),
  usePathname: () => '/research',
}))
const acts: any = {}
vi.mock('@/lib/hooks/useResearch', () => ({ useResearchActions: () => acts }))
import SettingsTab from './SettingsTab'

const project: any = {
  id: 'a', name: 'Proj', slug: 'x', summary: '', visibility: 'hidden', repoUrl: null, stats: {},
  startDate: '2026-01-01', endDate: '2026-02-01', deadlineLabel: null, deadlineDate: null,
  phases: [], tasks: [], gates: [], decisions: [], suites: [], resources: [], domains: [],
}
const mut = (fn: any) => ({ mutateAsync: fn, isPending: false })

describe('SettingsTab', () => {
  beforeEach(() => {
    replace.mockClear()
    for (const k of ['updateProject', 'deleteProject', 'addResource', 'removeResource', 'addDomain', 'removeDomain'])
      acts[k] = mut(vi.fn().mockResolvedValue({}))
  })
  it('adding hostname Foo.Example.com:443 sends it and displays the server\'s normalized value', async () => {
    acts.addDomain = mut(vi.fn().mockResolvedValue({ id: 'd', hostname: 'foo.example.com' }))
    render(<SettingsTab project={project} />)
    fireEvent.change(screen.getByLabelText('Hostname'), { target: { value: 'Foo.Example.com:443' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add subdomain' }))
    await waitFor(() => expect(acts.addDomain.mutateAsync).toHaveBeenCalledWith({ id: 'a', hostname: 'Foo.Example.com:443' }))
    expect(await screen.findByText(/foo\.example\.com/)).toBeInTheDocument()
  })
  it('shows the server\'s conflict message when the host is taken', async () => {
    acts.addDomain = mut(vi.fn().mockRejectedValue({ response: { status: 409, data: { message: 'Hostname already paired to a project' } } }))
    render(<SettingsTab project={project} />)
    fireEvent.change(screen.getByLabelText('Hostname'), { target: { value: 'a.b.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add subdomain' }))
    expect(await screen.findByText('Hostname already paired to a project')).toBeInTheDocument()
  })
  it('switching to public asks for confirmation first', async () => {
    render(<SettingsTab project={project} />)
    fireEvent.click(screen.getByRole('switch', { name: /public/i }))
    expect(acts.updateProject.mutateAsync).not.toHaveBeenCalled()
    expect(screen.getByText(/anyone with the subdomain URL/i)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Make public' }))
    await waitFor(() => expect(acts.updateProject.mutateAsync).toHaveBeenCalledWith({ id: 'a', body: { visibility: 'public' } }))
  })
  it('delete requires typing the project name', async () => {
    render(<SettingsTab project={project} />)
    const btn = screen.getByRole('button', { name: 'Delete project' })
    expect(btn).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Type the project name to confirm'), { target: { value: 'Proj' } })
    expect(btn).toBeEnabled()
    fireEvent.click(btn)
    await waitFor(() => expect(acts.deleteProject.mutateAsync).toHaveBeenCalledWith('a'))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/research?x=1'))
  })
})
