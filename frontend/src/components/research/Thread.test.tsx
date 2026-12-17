import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const del = vi.fn()
const post = vi.fn()
let postState: any = { isError: false }
let data: any[] = []
vi.mock('@/lib/hooks/useResearch', () => {
  const m = (fn = vi.fn()) => ({ mutate: fn, mutateAsync: fn, isPending: false, isError: false })
  return { useThread: () => ({ data, isLoading: false }),
    useResearchActions: () => ({ postEntry: { ...m(post), ...postState }, editEntry: m(), hideEntry: m(), deleteEntry: m(del) }) }
})
vi.mock('./AuthImage', () => ({ default: ({ alt }: { alt: string }) => <span>{alt}</span> }))
import Thread from './Thread'

const e = (id: string, createdAt: string, body: string, hidden = false) =>
  ({ id, taskId: 't', body, hidden, createdAt, editedAt: null, images: [] })

describe('Thread', () => {
  it('renders newest entry first', () => {
    data = [e('1', '2026-01-01T00:00:00Z', 'older'), e('2', '2026-02-01T00:00:00Z', 'newer')]
    render(<Thread taskId="t" />)
    const items = screen.getAllByRole('listitem')
    expect(items[0].textContent).toMatch(/newer/)
    expect(items[1].textContent).toMatch(/older/)
  })
  it('renders <script> as text', () => {
    data = [e('1', '2026-01-01T00:00:00Z', '<script>alert(1)</script>')]
    const { container } = render(<Thread taskId="t" />)
    expect(container.querySelector('script')).toBeNull()
    expect(screen.getByText('<script>alert(1)</script>')).toBeTruthy()
  })
  it('shows Hidden badge', () => {
    data = [e('1', '2026-01-01T00:00:00Z', 'x', true)]
    render(<Thread taskId="t" />)
    expect(screen.getByText('Hidden from public')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Unhide' })).toBeTruthy()
  })
  it('confirms delete', () => {
    data = [e('1', '2026-01-01T00:00:00Z', 'x')]
    render(<Thread taskId="t" />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(del).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))
    expect(del).toHaveBeenCalledWith('1')
  })
  it('shows empty state', () => {
    data = []
    render(<Thread taskId="t" />)
    expect(screen.getByText('No notes yet.')).toBeTruthy()
  })
  it('resets composer and error when taskId changes (keyed)', () => {
    data = []
    postState = { isError: true, error: { response: { data: { message: 'boom' } } } }
    const { rerender } = render(<Thread key="a" taskId="a" />)
    fireEvent.change(screen.getByLabelText('Add a note'), { target: { value: 'draft' } })
    expect(screen.getByText('boom')).toBeTruthy()
    postState = { isError: false }
    rerender(<Thread key="b" taskId="b" />)
    expect((screen.getByLabelText('Add a note') as HTMLTextAreaElement).value).toBe('')
    expect(screen.queryByText('boom')).toBeNull()
  })
})
