import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import LearnPanel from './LearnPanel'
import * as useIr from '@/lib/hooks/useIr'

const m = () => ({ mutateAsync: vi.fn(), isPending: false })
let actions: any

beforeEach(() => {
  actions = { learn: m(), createRemote: m(), saveButton: m(), send: m(), deleteRemote: m(), deleteButton: m() }
  vi.spyOn(useIr, 'useIrActions').mockReturnValue(actions)
  vi.spyOn(useIr, 'useIrRemotes').mockReturnValue({ data: [{ id: 'r1', name: 'TV', buttons: [] }] } as any)
})

describe('LearnPanel', () => {
  it('disables Save until a capture exists', async () => {
    actions.learn.mutateAsync.mockResolvedValue({ timings: [9000, 4500, 560] })
    render(<LearnPanel />)
    fireEvent.change(screen.getByLabelText(/button name/i), { target: { value: 'Power' } })
    expect(screen.getByRole('button', { name: /save/i })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /learn/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /save/i })).toBeEnabled())
  })

  it('shows "no signal" when learn times out', async () => {
    actions.learn.mutateAsync.mockRejectedValue({ response: { status: 408 } })
    render(<LearnPanel />)
    fireEvent.click(screen.getByRole('button', { name: /learn/i }))
    expect(await screen.findByText(/no signal/i)).toBeInTheDocument()
  })

  it('saves the capture under the chosen remote and label', async () => {
    actions.learn.mutateAsync.mockResolvedValue({ timings: [1, 2, 3] })
    actions.saveButton.mutateAsync.mockResolvedValue({})
    render(<LearnPanel />)
    fireEvent.change(screen.getByLabelText(/button name/i), { target: { value: 'Power' } })
    fireEvent.click(screen.getByRole('button', { name: /learn/i }))
    await waitFor(() => expect(screen.getByRole('button', { name: /save/i })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: /save/i }))
    await waitFor(() => expect(actions.saveButton.mutateAsync)
      .toHaveBeenCalledWith({ remoteId: 'r1', label: 'Power', timings: [1, 2, 3] }))
  })
})
