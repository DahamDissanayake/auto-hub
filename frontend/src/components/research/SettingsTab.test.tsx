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
  it('rerendering with a different project shows the new project values', () => {
    const { rerender } = render(<SettingsTab project={project} />)
    rerender(<SettingsTab project={{ ...project, id: 'b', name: 'Other' }} />)
    expect(screen.getByLabelText('Name')).toHaveValue('Other')
  })
  it('rejects a javascript: resource URL', async () => {
    render(<SettingsTab project={project} />)
    fireEvent.change(screen.getByLabelText('Label'), { target: { value: 'x' } })
    fireEvent.change(screen.getByLabelText('URL'), { target: { value: 'javascript:alert(1)' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add resource' }))
    expect(await screen.findByText(/http:\/\/ or https:\/\//)).toBeInTheDocument()
    expect(acts.addResource.mutateAsync).not.toHaveBeenCalled()
  })
  it('rejects end before start', async () => {
    render(<SettingsTab project={project} />)
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2025-01-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText(/End date must be/)).toBeInTheDocument()
    expect(acts.updateProject.mutateAsync).not.toHaveBeenCalled()
  })
  it('details save sends the expected body', async () => {
    render(<SettingsTab project={project} />)
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: ' New ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(acts.updateProject.mutateAsync).toHaveBeenCalledWith({
      id: 'a',
      body: { name: 'New', summary: '', startDate: '2026-01-01', endDate: '2026-02-01', deadlineLabel: null, deadlineDate: null, repoUrl: null },
    }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'N2' } })
    expect(screen.queryByText('Saved')).toBeNull()
  })
  it('delete stays disabled for mismatched name and different case', () => {
    render(<SettingsTab project={project} />)
    const btn = screen.getByRole('button', { name: 'Delete project' })
    const input = screen.getByLabelText('Type the project name to confirm')
    fireEvent.change(input, { target: { value: 'Pro' } })
    expect(btn).toBeDisabled()
    fireEvent.change(input, { target: { value: 'proj' } })
    expect(btn).toBeDisabled()
  })
})
