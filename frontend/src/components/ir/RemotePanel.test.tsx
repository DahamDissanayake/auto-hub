import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import RemotePanel from './RemotePanel'
import * as useIr from '@/lib/hooks/useIr'

const m = () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false })
let actions: any
const remotes = [
  { id: 'r1', name: 'TV', buttons: [{ id: 'b1', label: 'Power', carrierHz: 38000 }, { id: 'b2', label: 'Vol+', carrierHz: 38000 }] },
  { id: 'r2', name: 'AC', buttons: [{ id: 'b3', label: 'Cool', carrierHz: 38000 }] },
]

vi.mock('./IphonePanel', () => ({ default: ({ onBack }: any) => <button onClick={onBack}>back-stub</button> }))

beforeEach(() => {
  vi.useFakeTimers()
  actions = { learn: m(), createRemote: m(), saveButton: m(), send: m(), deleteRemote: m(), deleteButton: m() }
  vi.spyOn(useIr, 'useIrActions').mockReturnValue(actions)
  vi.spyOn(useIr, 'useIrRemotes').mockReturnValue({ data: remotes } as any)
})
afterEach(() => vi.useRealTimers())

describe('RemotePanel', () => {
  it('renders a tab per remote and a button per recorded signal', () => {
    render(<RemotePanel />)
    expect(screen.getByRole('tab', { name: 'TV' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'AC' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Power' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vol+' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cool' })).toBeNull()
  })

  it('press sends the button once', () => {
    render(<RemotePanel />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Power' }))
    fireEvent.pointerUp(screen.getByRole('button', { name: 'Power' }))
    expect(actions.send.mutateAsync).toHaveBeenCalledTimes(1)
    expect(actions.send.mutateAsync).toHaveBeenCalledWith({ id: 'b1', repeat: 1 })
  })

  it('holding repeats until released', async () => {
    render(<RemotePanel />)
    const b = screen.getByRole('button', { name: 'Vol+' })
    fireEvent.pointerDown(b)
    await act(async () => { await vi.advanceTimersByTimeAsync(900) })
    const held = actions.send.mutateAsync.mock.calls.length
    expect(held).toBeGreaterThan(2)
    fireEvent.pointerUp(b)
    await act(async () => { await vi.advanceTimersByTimeAsync(900) })
    expect(actions.send.mutateAsync.mock.calls.length).toBe(held)
  })

  it('opens the iPhone view and comes back', () => {
    render(<RemotePanel />)
    fireEvent.click(screen.getByRole('button', { name: 'iPhone' }))
    expect(screen.queryByRole('button', { name: 'Power' })).toBeNull()
    fireEvent.click(screen.getByText('back-stub'))
    expect(screen.getByRole('button', { name: 'Power' })).toBeInTheDocument()
  })
})
