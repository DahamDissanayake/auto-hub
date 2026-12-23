import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import IphonePanel from './IphonePanel'
import * as useIr from '@/lib/hooks/useIr'

const remotes = [{ id: 'r1', name: 'AC', buttons: [{ id: 'b1', label: 'Up', carrierHz: 38000 }] }]
const link = `${window.location.origin}/api/public/ir/buttons/b1/press`
let actions: any
let writeText: any

const setup = (key: any) => {
  vi.spyOn(useIr, 'useIrKey').mockReturnValue({ data: key } as any)
  return render(<IphonePanel remotes={remotes} onBack={() => {}} />)
}
const none = { active: false, createdAt: null, lastUsedAt: null }
const active = { active: true, createdAt: '2026-12-23T10:00:00Z', lastUsedAt: null }
const click = async (el: HTMLElement) => { await act(async () => { fireEvent.click(el) }) }

beforeEach(() => {
  actions = {
    create: { mutateAsync: vi.fn().mockResolvedValue({ key: 'ir_secret' }), isPending: false },
    revoke: { mutateAsync: vi.fn().mockResolvedValue({}), isPending: false },
  }
  vi.spyOn(useIr, 'useIrKeyActions').mockReturnValue(actions)
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})
afterEach(() => vi.restoreAllMocks())

describe('IphonePanel', () => {
  it('creates a key and shows it once', async () => {
    setup(none)
    await click(screen.getByRole('button', { name: 'Create key' }))
    expect(screen.getByDisplayValue('ir_secret')).toBeInTheDocument()
    expect(screen.getByText("Copy this now. It won't be shown again.")).toBeInTheDocument()
    await click(screen.getByRole('button', { name: 'Copy key' }))
    expect(writeText).toHaveBeenCalledWith('ir_secret')
  })

  it('shows key dates and asks before replacing or cancelling', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    setup(active)
    expect(screen.getByText(/Created .*2026/)).toBeInTheDocument()
    expect(screen.getByText(/Never used/)).toBeInTheDocument()
    await click(screen.getByRole('button', { name: 'Replace key' }))
    await click(screen.getByRole('button', { name: 'Cancel key' }))
    expect(actions.create.mutateAsync).not.toHaveBeenCalled()
    expect(actions.revoke.mutateAsync).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    await click(screen.getByRole('button', { name: 'Cancel key' }))
    expect(actions.revoke.mutateAsync).toHaveBeenCalledTimes(1)
  })

  it('copies the exact link for a button', async () => {
    setup(active)
    expect(screen.getByText('AC Up')).toBeInTheDocument()
    expect(screen.getByDisplayValue(link)).toHaveAttribute('readonly')
    await click(screen.getByRole('button', { name: 'Copy link for AC Up' }))
    expect(writeText).toHaveBeenCalledWith(link)
  })

  it('says so when copying fails', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    setup(active)
    await click(screen.getByRole('button', { name: 'Copy link for AC Up' }))
    expect(screen.getByText("Couldn't copy. Select the text instead.")).toBeInTheDocument()
  })

  it('warns when opened at a non-https address', () => {
    setup(active)
    expect(screen.getByText('Open AutoHub at its public https address before copying links.')).toBeInTheDocument()
  })

  it('shows an error when creating the key fails', async () => {
    actions.create.mutateAsync.mockRejectedValue(new Error('x'))
    setup(none)
    await click(screen.getByRole('button', { name: 'Create key' }))
    expect(screen.getByText("Couldn't create the key.")).toBeInTheDocument()
  })

  it('tells you to show the reply, so a failed press is visible', () => {
    setup(active)
    expect(screen.getByText('Add "Show Notification" with Contents of URL, so you see if a press fails.')).toBeInTheDocument()
  })

  it('shows a failed cancel beside the key, not below the links', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    actions.revoke.mutateAsync.mockRejectedValue(new Error('x'))
    setup(active)
    await click(screen.getByRole('button', { name: 'Cancel key' }))
    const section = screen.getByRole('heading', { name: 'Secret key' }).closest('section')!
    expect(section).toHaveTextContent("Couldn't cancel the key. It still works.")
  })

  it('shows a failed copy in the row that failed', async () => {
    writeText.mockRejectedValue(new Error('denied'))
    setup(active)
    await click(screen.getByRole('button', { name: 'Copy link for AC Up' }))
    expect(screen.getByDisplayValue(link).parentElement!.parentElement).toHaveTextContent("Couldn't copy. Select the text instead.")
  })
})
