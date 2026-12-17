import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

const replace = vi.fn()
const mutate = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: replace, replace }),
  useSearchParams: () => new URLSearchParams('tab=tasks'),
  usePathname: () => '/research',
}))
vi.mock('@/lib/hooks/useResearch', () => ({
  useResearchActions: () => ({ setDone: { mutate } }),
}))
vi.mock('./Thread', () => ({ default: () => null }))
import TasksTab from './TasksTab'
import TaskDrawer from './TaskDrawer'

const mk = (o: any) => ({
  id: 'id-' + o.code, projectId: 'p', phaseId: 'ph1', workstream: 'A', dependsOn: [], weekStart: 1, weekEnd: 2,
  effortDays: 1, critical: false, twoPerson: false, steps: [], tests: '', doneWhen: '', gateCode: null,
  decisionCodes: [], suiteCodes: [], done: false, doneAt: null, title: o.code, ...o,
})
const project: any = {
  id: 'p', phases: [{ id: 'ph1', projectId: 'p', position: 1, name: 'Phase One', week: 'W1', lede: 'lede', gateCode: null, art: null }],
  tasks: [
    mk({ code: 'T0.1', title: 'Alpha', done: true }),
    mk({ code: 'T0.2', title: 'Bravo', dependsOn: ['T0.1'], steps: ['solder the zebra'] }),
    mk({ code: 'T0.3', title: 'Charlie', dependsOn: ['T0.2'], critical: true, workstream: 'B', tests: 'run tests', doneWhen: 'it works' }),
  ],
}

describe('TasksTab', () => {
  beforeEach(() => { mutate.mockClear(); replace.mockClear() })
  it('Ready now filter hides tasks with unmet dependencies and done tasks', () => {
    render(<TasksTab project={project} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ready now' }))
    expect(screen.getByText('Bravo')).toBeInTheDocument()
    expect(screen.queryByText('Alpha')).toBeNull()
    expect(screen.queryByText('Charlie')).toBeNull()
  })
  it('search matches text inside steps', () => {
    render(<TasksTab project={project} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zebra' } })
    expect(screen.getByText('Bravo')).toBeInTheDocument()
    expect(screen.queryByText('Alpha')).toBeNull()
    expect(screen.getByText(/1 of 3/)).toBeInTheDocument()
  })
  it('clicking the tick calls setDone with the toggled value', () => {
    render(<TasksTab project={project} />)
    fireEvent.click(screen.getAllByRole('button', { name: /mark T0\.2 done/i })[0])
    expect(mutate).toHaveBeenCalledWith({ id: 'id-T0.2', done: true })
    fireEvent.click(screen.getByRole('button', { name: /mark T0\.1 not done/i }))
    expect(mutate).toHaveBeenCalledWith({ id: 'id-T0.1', done: false })
  })
  it('shows waiting on line and opens drawer via ?task=', () => {
    render(<TasksTab project={project} />)
    expect(screen.getByText(/waiting on/i)).toHaveTextContent('T0.2')
    fireEvent.click(screen.getAllByRole('button', { name: /open/i })[0])
    expect(replace).toHaveBeenCalledWith(expect.stringContaining('task=T0.1'))
  })
  it('empty filter result shows the empty message', () => {
    render(<TasksTab project={project} />)
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nomatchxyz' } })
    expect(screen.getByText(/no tasks match/i)).toBeInTheDocument()
  })
  it('opening a card shows steps, tests and done-when', () => {
    const t = project.tasks[1]
    render(<TaskDrawer task={{ ...t, tests: 'run tests', doneWhen: 'it works' }} onClose={() => {}}><i data-testid="slot" /></TaskDrawer>)
    expect(screen.getByText('solder the zebra')).toBeInTheDocument()
    expect(screen.getByText('run tests')).toBeInTheDocument()
    expect(screen.getByText('it works')).toBeInTheDocument()
    expect(screen.getByTestId('slot')).toBeInTheDocument()
  })
})


describe('TaskDrawer a11y', () => {
  it('moves focus in, traps Tab, closes on Escape/scrim, restores focus', () => {
    const opener = document.createElement('button'); document.body.appendChild(opener); opener.focus()
    const onClose = vi.fn()
    const { unmount } = render(<TaskDrawer task={project.tasks[1]} onClose={onClose} />)
    const dialog = screen.getByRole('dialog')
    expect(document.activeElement).toBe(dialog)
    const close = screen.getByRole('button', { name: 'Close' })
    close.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(close) // only focusable: wraps to itself
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(close)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByTestId('scrim'))
    expect(onClose).toHaveBeenCalledTimes(2)
    unmount()
    expect(document.activeElement).toBe(opener)
    opener.remove()
  })
})
