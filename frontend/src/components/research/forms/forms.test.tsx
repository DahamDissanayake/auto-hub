import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

const create = vi.fn(); const update = vi.fn(); const remove = vi.fn()
vi.mock('@/lib/hooks/useResearch', () => ({ useResearchActions: () => ({ create: { mutate: create }, update: { mutate: update }, remove: { mutate: remove } }) }))
import TaskForm from './TaskForm'
import GateForm from './GateForm'
import DecisionForm from './DecisionForm'
import SuiteForm from './SuiteForm'
import PhaseForm from './PhaseForm'
import EditDrawer from '../EditDrawer'

const mk = (code: string, o: any = {}) => ({ id: 'id-' + code, projectId: 'p', phaseId: 'ph1', code, title: code, workstream: 'W', dependsOn: [],
  weekStart: 1, weekEnd: 2, effortDays: 1, critical: false, twoPerson: false, steps: [], tests: '', doneWhen: '', gateCode: null,
  decisionCodes: [], suiteCodes: [], done: false, doneAt: null, ...o })
const project: any = {
  id: 'p',
  gates: [{ id: 'g1', code: 'G1', name: 'Gate', date: '2026-01-02', passCriteria: '', fallback: '', taskCodes: ['T1'] }],
  phases: [{ id: 'ph1', position: 1, name: 'One', week: 'W1', lede: '', gateCode: 'G1' }],
  decisions: [{ id: 'd1', code: 'D1', title: 'Dec', options: ['a', 'b'], measure: '', pickRule: '', taskCodes: ['T1'] }],
  suites: [{ id: 's1', code: 'S1', title: 'Suite', covers: '', measured: '', passLine: '', runs: '' }],
  tasks: [mk('T1', { gateCode: 'G1', decisionCodes: ['D1'], suiteCodes: ['S1'] }), mk('T2', { dependsOn: ['T1'] })],
}
const fill = (l: string, v: string) => fireEvent.change(screen.getByLabelText(l), { target: { value: v } })
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }))
const dup = (_v: unknown, o: any) => o.onError({ response: { status: 409, data: { message: 'Duplicate code in this project' } } })
beforeEach(() => { create.mockReset(); update.mockReset(); remove.mockReset() })

describe.each([
  ['GateForm', (p: any) => <GateForm project={project} {...p} />, 'gates', 'Name', 'gate', project.gates[0]],
  ['DecisionForm', (p: any) => <DecisionForm project={project} {...p} />, 'decisions', 'Title', 'decision', project.decisions[0]],
  ['SuiteForm', (p: any) => <SuiteForm project={project} {...p} />, 'suites', 'Title', 'suite', project.suites[0]],
])('%s', (_n, R: any, kind, titleLabel, prop, existing) => {
  it('validates required fields', () => {
    render(R({ onDone: () => {} })); save()
    expect(create).not.toHaveBeenCalled()
    expect(screen.getByText('Code is required')).toBeInTheDocument()
  })
  it('creates with a payload and shows 409 inline on code', () => {
    create.mockImplementation(dup)
    render(R({ onDone: () => {} }))
    fill('Code', 'X1'); fill(titleLabel, 'name'); save()
    expect(create.mock.calls[0][0].kind).toBe(kind)
    expect(create.mock.calls[0][0].body.code).toBe('X1')
    expect(screen.getByText('Duplicate code in this project')).toBeInTheDocument()
  })
  it('edit locks code and omits it from the update payload', () => {
    render(R({ onDone: () => {}, [prop]: existing }))
    expect(screen.getByLabelText('Code')).toBeDisabled()
    expect(screen.getByText('Codes cannot be changed because other items reference them')).toBeInTheDocument()
    save()
    const v = update.mock.calls[0][0]
    expect(v.kind).toBe(kind); expect(v.id).toBe(existing.id); expect(v.body).not.toHaveProperty('code')
  })
})

describe('TaskForm update and nulls', () => {
  it('update payload has kind, id and no code; cleared optionals are null', () => {
    render(<TaskForm project={project} task={project.tasks[0]} onDone={() => {}} />)
    expect(screen.getByLabelText('Code')).toBeDisabled()
    fill('Workstream', ''); fill('Phase', ''); fill('Gate', ''); fill('Week start', ''); fill('Week end', ''); fill('Effort days', '')
    save()
    const v = update.mock.calls[0][0]
    expect(v.kind).toBe('tasks'); expect(v.id).toBe('id-T1'); expect(v.body).not.toHaveProperty('code')
    expect(v.body).toMatchObject({ workstream: null, phaseId: null, gateCode: null, weekStart: null, weekEnd: null, effortDays: null })
  })
  it('empty weekStart with weekEnd set is accepted', () => {
    render(<TaskForm project={project} onDone={() => {}} />)
    fill('Code', 'T9'); fill('Title', 'x'); fill('Week end', '4'); save()
    expect(create.mock.calls[0][0].body).toMatchObject({ weekStart: null, weekEnd: 4 })
  })
  it('delete warning lists real references', () => {
    render(<TaskForm project={project} task={project.tasks[0]} onDone={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    const t = screen.getByText(/Delete T1\?/).textContent!
    expect(t).toContain('Tasks depending on it: T2')
    expect(t).toContain('Gates listing it: G1')
    expect(t).toContain('Decisions listing it: D1')
    expect(t).toContain('thread entries and images are removed')
  })
})

describe('other delete warnings', () => {
  const warn = (node: any, re: RegExp) => {
    render(node); fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(remove).not.toHaveBeenCalled()
    expect(screen.getByText(re).textContent).toBeTruthy()
    return screen.getByText(re).textContent!
  }
  it('gate lists tasks and phases', () => {
    const t = warn(<GateForm project={project} gate={project.gates[0]} onDone={() => {}} />, /Delete gate G1/)
    expect(t).toContain('Tasks using it: T1'); expect(t).toContain('Phases using it: One')
  })
  it('decision lists tasks', () => {
    expect(warn(<DecisionForm project={project} decision={project.decisions[0]} onDone={() => {}} />, /Delete decision D1/)).toContain('Tasks referencing it: T1')
  })
  it('suite lists tasks', () => {
    expect(warn(<SuiteForm project={project} suite={project.suites[0]} onDone={() => {}} />, /Delete suite S1/)).toContain('Tasks referencing it: T1')
  })
  it('phase delete needs confirmation, says tasks unphased, no thread sentence', () => {
    const t = warn(<PhaseForm project={project} phase={project.phases[0]} onDone={() => {}} />, /Delete phase One/)
    expect(t).toContain('2 task(s) become unphased'); expect(t).not.toMatch(/thread/)
    fireEvent.click(screen.getByRole('button', { name: 'Confirm delete' }))
    expect(remove.mock.calls[0][0]).toEqual({ kind: 'phases', id: 'ph1' })
  })
})

describe('EditDrawer focus', () => {
  it('focuses in on open and returns focus on close', () => {
    const opener = document.createElement('button'); document.body.appendChild(opener); opener.focus()
    const { unmount } = render(<EditDrawer title="E" onClose={() => {}}><button>x</button></EditDrawer>)
    expect(screen.getByRole('dialog')).toHaveFocus()
    unmount()
    expect(opener).toHaveFocus()
  })
})
