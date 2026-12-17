import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const fns = { edit: vi.fn(), hide: vi.fn(), del: vi.fn() }
vi.mock('@/lib/hooks/useResearch', () => ({
  useResearchActions: () => ({
    editEntry: { mutateAsync: fns.edit, isPending: false },
    hideEntry: { mutateAsync: fns.hide },
    deleteEntry: { mutateAsync: fns.del },
  }),
}))
vi.mock('./AuthImage', () => ({ default: ({ alt }: { alt: string }) => <span>{alt}</span> }))
import ThreadEntry from './ThreadEntry'

const mk = (o: any = {}) => ({ id: 'e1', taskId: 't', body: 'hello', hidden: false, createdAt: '2026-01-01T00:00:00Z', editedAt: null, images: [], ...o })
beforeEach(() => { Object.values(fns).forEach((f) => f.mockReset().mockResolvedValue({})) })

describe('ThreadEntry', () => {
  it('edit saves trimmed text', async () => {
    render(<ul><ThreadEntry entry={mk()} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText('Edit note'), { target: { value: ' new ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(fns.edit).toHaveBeenCalledWith({ id: 'e1', body: 'new' }))
  })
  it('rejects empty text when no images', () => {
    render(<ul><ThreadEntry entry={mk()} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    fireEvent.change(screen.getByLabelText('Edit note'), { target: { value: '  ' } })
    expect((screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('hide and unhide call the mutation', async () => {
    const { rerender } = render(<ul><ThreadEntry entry={mk()} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }))
    await waitFor(() => expect(fns.hide).toHaveBeenCalledWith({ id: 'e1', hidden: true }))
    rerender(<ul><ThreadEntry entry={mk({ hidden: true })} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Unhide' }))
    await waitFor(() => expect(fns.hide).toHaveBeenLastCalledWith({ id: 'e1', hidden: false }))
  })
  it('surfaces hide failure inline', async () => {
    fns.hide.mockRejectedValue({ response: { data: { message: 'nope' } } })
    render(<ul><ThreadEntry entry={mk()} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }))
    expect((await screen.findByRole('alert')).textContent).toBe('nope')
  })
  it('delete needs confirmation', async () => {
    render(<ul><ThreadEntry entry={mk()} /></ul>)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(fns.del).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))
    await waitFor(() => expect(fns.del).toHaveBeenCalledWith('e1'))
  })
  it('lightbox opens, Escape closes only it, focus stable on rerender', () => {
    const entry = mk({ images: [{ id: 'i1', mimeType: 'image/png', size: 1, position: 0 }] })
    const outer = vi.fn()
    document.addEventListener('keydown', outer)
    const { rerender } = render(<ul><ThreadEntry entry={entry} /></ul>)
    fireEvent.click(screen.getByLabelText('Enlarge image 1'))
    const dlg = screen.getByRole('dialog')
    expect(document.activeElement).toBe(dlg)
    const btn = screen.getByLabelText('Close preview'); btn.focus()
    rerender(<ul><ThreadEntry entry={{ ...entry }} /></ul>)
    expect(document.activeElement).toBe(btn)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    document.removeEventListener('keydown', outer)
  })
})
