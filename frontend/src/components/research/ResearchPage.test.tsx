import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
vi.mock('@/components/research/ResearchApp', () => ({ default: () => <div>research-app</div> }))
import ResearchPage from '../../app/(app)/research/page'

describe('ResearchPage', () => {
  it('renders ResearchApp inside Suspense', () => {
    render(<ResearchPage />)
    expect(screen.getByText('research-app')).toBeInTheDocument()
  })
})
