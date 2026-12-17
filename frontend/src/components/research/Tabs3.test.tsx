import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
const replace = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }), useSearchParams: () => new URLSearchParams('tab=gates'), usePathname: () => '/research/a',
}))
const mutate = vi.fn()
vi.mock('@/lib/hooks/useResearch', () => ({ useResearchActions: () => ({ setChoice: { mutate } }) }))
import GatesTab from './GatesTab'
import DecisionsTab from './DecisionsTab'
import SuitesTab from './SuitesTab'

const t = (code: string, gateCode: string, done: boolean): any => ({ id: code, code, gateCode, done })
const gate = (code: string, date: string, taskCodes: string[]): any => ({ id: code, code, name: 'N' + code, date, passCriteria: 'pc', fallback: 'fb', taskCodes })
const base: any = { tasks: [], gates: [], decisions: [], suites: [] }
beforeEach(() => { mutate.mockClear(); replace.mockClear() })

describe('GatesTab', () => {
  const p = { ...base, tasks: [t('A1', 'G1', true), t('B1', 'G2', false)], gates: [gate('G1', '2026-01-01', ['A1']), gate('G2', '2026-02-01', ['B1', 'ZZ'])] }
  it('Gate with all tasks done renders as passed', () => {
    render(<GatesTab project={p} />)
    expect(screen.getByText('Passed')).toBeInTheDocument()
  })
  it('first unpassed gate is marked next', () => {
    render(<GatesTab project={{ ...p, tasks: [t('A1', 'G1', false), t('B1', 'G2', false)] }} />)
    expect(screen.getByText('Next gate').closest('.gcard')).toHaveTextContent('G1')
  })
  it('link chips set ?task preserving params and skip unknown codes', () => {
    render(<GatesTab project={p} />)
    expect(screen.queryByText('ZZ')).toBeNull()
    fireEvent.click(screen.getByText('B1'))
    expect(replace).toHaveBeenCalledWith('/research/a?tab=gates&task=B1')
  })
  it('shows empty state', () => {
    render(<GatesTab project={base} />)
    expect(screen.getByText(/No gates/)).toBeInTheDocument()
  })
})

describe('DecisionsTab', () => {
  const d = (chosen: string | null): any => ({ id: 'd1', code: 'D1', title: 'T', options: ['a', 'b'], measure: 'M', pickRule: 'R', taskCodes: [], chosen, notes: 'n' })
  it('choosing a decision option calls setDecisionChoice with it', () => {
    render(<DecisionsTab project={{ ...base, decisions: [d(null)] }} />)
    expect(screen.getByText('M')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'b' }))
    expect(mutate).toHaveBeenCalledWith({ id: 'd1', chosen: 'b', notes: 'n' })
  })
  it('clicking the chosen option again clears it', () => {
    render(<DecisionsTab project={{ ...base, decisions: [d('a')] }} />)
    fireEvent.click(screen.getByRole('button', { name: 'a' }))
    expect(mutate).toHaveBeenCalledWith({ id: 'd1', chosen: null, notes: 'n' })
  })
  it('saves notes on blur only when changed', () => {
    render(<DecisionsTab project={{ ...base, decisions: [d('a')] }} />)
    const ta = screen.getByLabelText(/Result notes/)
    fireEvent.blur(ta); expect(mutate).not.toHaveBeenCalled()
    fireEvent.change(ta, { target: { value: 'new' } }); fireEvent.blur(ta)
    expect(mutate).toHaveBeenCalledWith({ id: 'd1', chosen: 'a', notes: 'new' })
  })
})

describe('SuitesTab', () => {
  it('SuitesTab renders one card per suite', () => {
    const s = (i: number): any => ({ id: 's' + i, code: 'S' + i, title: 'T', covers: 'c', measured: 'm', passLine: 'p', runs: 'r' })
    const { container } = render(<SuitesTab project={{ ...base, suites: [s(1), s(2)] }} />)
    expect(container.querySelectorAll('.sc')).toHaveLength(2)
  })
})
