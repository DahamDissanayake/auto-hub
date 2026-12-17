import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import Composer from './Composer'

const file = (name: string, size: number, type = 'image/png') => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}
beforeEach(() => {
  ;(URL as any).createObjectURL = vi.fn(() => 'blob:t')
  ;(URL as any).revokeObjectURL = vi.fn()
})
const pick = (files: File[]) => fireEvent.change(screen.getByLabelText('Add images'), { target: { files } })

describe('Composer', () => {
  it('blocks a 9 MB file and shows a message', () => {
    render(<Composer onSubmit={vi.fn()} />)
    pick([file('big.png', 9 * 1024 * 1024)])
    expect(screen.getByRole('alert').textContent).toMatch(/8 MB/)
    expect(screen.queryByAltText('Selected image 1')).toBeNull()
  })
  it('blocks an 11th image', () => {
    render(<Composer onSubmit={vi.fn()} />)
    pick(Array.from({ length: 11 }, (_, i) => file(`a${i}.png`, 10)))
    expect(screen.getAllByAltText(/Selected image/)).toHaveLength(10)
    expect(screen.getByRole('alert').textContent).toMatch(/At most 10/)
  })
  it('blocks disallowed types', () => {
    render(<Composer onSubmit={vi.fn()} />)
    pick([file('a.svg', 10, 'image/svg+xml')])
    expect(screen.getByRole('alert').textContent).toMatch(/JPG, PNG/)
  })
  it('submit is disabled when empty', () => {
    render(<Composer onSubmit={vi.fn()} />)
    expect((screen.getByRole('button', { name: 'Post' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('removes a thumbnail, revoking its url; submits and resets', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<Composer onSubmit={onSubmit} />)
    pick([file('a.png', 10)])
    fireEvent.click(screen.getByLabelText('Remove image 1'))
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:t')
    fireEvent.change(screen.getByLabelText('Add a note'), { target: { value: 'hi' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ body: 'hi', files: [] }))
    await waitFor(() => expect((screen.getByLabelText('Add a note') as HTMLTextAreaElement).value).toBe(''))
  })
})

describe('Composer polish', () => {
  it('ignores duplicates and shows all messages', () => {
    render(<Composer onSubmit={vi.fn()} />)
    const a = file('a.png', 10)
    pick([a, a, file('big.png', 9 * 1024 * 1024)])
    expect(screen.getAllByAltText(/Selected image/)).toHaveLength(1)
    const t = screen.getByRole('alert').textContent
    expect(t).toMatch(/already added/); expect(t).toMatch(/8 MB/)
  })
})
