import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import TaskCard from './TaskCard'

const task: any = { id: 'i1', code: 'T1', title: 'Title', weekStart: 2, weekEnd: 3, critical: true, gateCode: 'G1', done: false, dependsOn: [], steps: [], workstream: 'A' }
describe('TaskCard', () => {
  it('renders id, weeks, chips and aria-pressed tick', () => {
    const onToggle = vi.fn()
    render(<TaskCard task={task} ready waitingOn={[]} onOpen={() => {}} onToggle={onToggle} />)
    expect(screen.getByText('T1')).toBeInTheDocument()
    expect(screen.getByText(/W2/)).toBeInTheDocument()
    expect(screen.getByText(/critical/i)).toBeInTheDocument()
    expect(screen.getByText('G1')).toBeInTheDocument()
    const tick = screen.getByRole('button', { name: /mark T1 done/i })
    expect(tick).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(tick)
    expect(onToggle).toHaveBeenCalled()
  })
})
