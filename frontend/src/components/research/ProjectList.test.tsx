import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

const push = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: push }),
  useSearchParams: () => new URLSearchParams(),
}))
const projects: any = { data: [] }
vi.mock('@/lib/hooks/useResearch', () => ({
  useProjects: () => ({ data: projects.data, isLoading: false }),
  useResearchActions: () => ({
    createProject: { mutateAsync: vi.fn(), isPending: false },
    importReflexVla: { mutateAsync: vi.fn(), isPending: false },
  }),
}))
import ProjectList from './ProjectList'

const stats = { done: 0, total: 0, currentWeek: 1, totalWeeks: 1, nextGate: null, daysToDeadline: null, effortDone: 0, effortTotal: 0 }
const p = (slug: string) => ({ id: slug, name: `P ${slug}`, slug, summary: '', visibility: 'public', repoUrl: null, stats })

describe('ProjectList', () => {
  it('shows projects and an Import Reflex-VLA button only when none has slug reflex-vla', () => {
    projects.data = [p('other')]
    const { unmount } = render(<ProjectList onOpen={vi.fn()} />)
    expect(screen.getByText('P other')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Import Reflex-VLA/ })).toBeInTheDocument()
    unmount()
    projects.data = [p('reflex-vla')]
    render(<ProjectList onOpen={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /Import Reflex-VLA/ })).toBeNull()
  })
})
