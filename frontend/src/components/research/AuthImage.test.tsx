import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

vi.mock('@/lib/api', () => ({ default: { get: vi.fn() } }))
import api from '@/lib/api'
import AuthImage from './AuthImage'

describe('AuthImage', () => {
  beforeEach(() => {
    ;(URL as any).createObjectURL = vi.fn(() => 'blob:x')
    ;(URL as any).revokeObjectURL = vi.fn()
    ;(api.get as any).mockResolvedValue({ data: new Blob(['a']) })
  })
  it('shows a placeholder when the image fails to load', async () => {
    ;(api.get as any).mockRejectedValue(new Error('x'))
    render(<AuthImage imageId="i2" alt="pic" />)
    expect(await screen.findByLabelText('Image failed to load')).toBeInTheDocument()
  })
  it('shows blob url and revokes on unmount', async () => {
    const { unmount } = render(<AuthImage imageId="i1" alt="pic" />)
    const img = await waitFor(() => screen.getByAltText('pic'))
    expect(img.getAttribute('src')).toBe('blob:x')
    expect(api.get).toHaveBeenCalledWith('/api/research/images/i1', { responseType: 'blob' })
    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x')
  })
})
