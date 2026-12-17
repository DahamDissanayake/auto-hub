import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const create = vi.fn()
const update = vi.fn()
const remove = vi.fn()
vi.mock('@/lib/hooks/useResearch', () => ({ useResearchActions: () => ({ create: { mutate: create }, update: { mutate: update }, remove: { mutate: remove } }) }))
import TaskForm from './TaskForm'
import PhaseForm from './PhaseForm'
import EditDrawer from '../EditDrawer'

const mk = (code: string, o: any = {}) => ({ id: 'id-' + code, projectId: 'p', phaseId: 'ph1', code, title: code, workstream: null, dependsOn: [],
  weekStart: 1, weekEnd: 2, effortDays: 1, critical: false, twoPerson: false, steps: [], tests: '', doneWhen: '', gateCode: null,
  decisionCodes: [], suiteCodes: [], done: false, doneAt: null, ...o })
const project: any = {
  id: 'p', gates: [{ id: 'g1', code: 'G1', taskCodes: [] }], decisions: [], suites: [],
  phases: [{ id: 'ph1', position: 1, name: 'One', week: null, lede: '', gateCode: null }],
  tasks: [mk('T1'), mk('T2')],
}
const fill = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } })

describe('TaskForm', () => {
  beforeEach(() => { create.mockReset(); update.mockReset(); remove.mockReset() })
  it('splits steps textarea into an array by line, dropping blanks', () => {
    render(<TaskForm project={project} onDone={() => {}} />)
    fill('Code', 'T9'); fill('Title', 'Nine')
    fill('Steps (one per line)', 'a\n\n  b  \n\n')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(create.mock.calls[0][0].body.steps).toEqual(['a', 'b'])
    expect(create.mock.calls[0][0].kind).toBe('tasks')
  })
  it("shows the server's duplicate-code message on the code field", () => {
    create.mockImplementation((_v, o) => o.onError({ response: { status: 409, data: { message: 'Duplicate task code in this project' } } }))
    render(<TaskForm project={project} onDone={() => {}} />)
    fill('Code', 'T1'); fill('Title', 'x')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    const code = screen.getByLabelText('Code')
    expect(code).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Duplicate task code in this project')).toBeInTheDocument()
  })
  it('depends-on options exclude the task itself', () => {
    render(<TaskForm project={project} task={project.tasks[0]} onDone={() => {}} />)
    expect(screen.queryByRole('checkbox', { name: 'T1' })).toBeNull()
    expect(screen.getByRole('checkbox', { name: 'T2' })).toBeInTheDocument()
  })
  it('rejects weekEnd before weekStart without calling the server', () => {
    render(<TaskForm project={project} onDone={() => {}} />)
    fill('Code', 'T9'); fill('Title', 'x'); fill('Week start', '5'); fill('Week end', '3')
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(create).not.toHaveBeenCalled()
    expect(screen.getByText(/on or after the start week/)).toBeInTheDocument()
  })
  it('delete needs confirmation and warns about thread entries', () => {
    render(<TaskForm project={project} task={project.tasks[0]} onDone={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(remove).not.toHaveBeenCalled()
    expect(screen.getByText(/thread entries and images/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))
    expect(remove.mock.calls[0][0]).toEqual({ kind: 'tasks', id: 'id-T1' })
  })
})

describe('PhaseForm and EditDrawer', () => {
  it('requires a name', () => {
    render(<PhaseForm project={project} onDone={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByText('Name is required')).toBeInTheDocument()
  })
  it('EditDrawer closes on Escape and is a labelled dialog', () => {
    const close = vi.fn()
    render(<EditDrawer title="Edit" onClose={close}><button>x</button></EditDrawer>)
    expect(screen.getByRole('dialog', { name: 'Edit' })).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(close).toHaveBeenCalled()
  })
})
