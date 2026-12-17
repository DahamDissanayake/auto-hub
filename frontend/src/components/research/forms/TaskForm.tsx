'use client'
import { useState, type FormEvent } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail, ResearchTask } from '@/lib/research/types'
import { CodeField, Field, FormActions, MultiSelect, parseLines, taskDeleteWarning, toApiErr, withoutCode } from './common'

interface Props { project: ProjectDetail; task?: ResearchTask; defaultPhaseId?: string | null; onDone: () => void }

export default function TaskForm({ project, task, defaultPhaseId, onDone }: Props) {
  const { create, update, remove } = useResearchActions()
  const [code, setCode] = useState(task?.code ?? '')
  const [title, setTitle] = useState(task?.title ?? '')
  const [phaseId, setPhaseId] = useState(task?.phaseId ?? defaultPhaseId ?? '')
  const [workstream, setWorkstream] = useState(task?.workstream ?? '')
  const [dependsOn, setDependsOn] = useState<string[]>(task?.dependsOn ?? [])
  const [weekStart, setWeekStart] = useState(task?.weekStart != null ? String(task.weekStart) : '')
  const [weekEnd, setWeekEnd] = useState(task?.weekEnd != null ? String(task.weekEnd) : '')
  const [effort, setEffort] = useState(task?.effortDays != null ? String(task.effortDays) : '')
  const [critical, setCritical] = useState(task?.critical ?? false)
  const [twoPerson, setTwoPerson] = useState(task?.twoPerson ?? false)
  const [gateCode, setGateCode] = useState(task?.gateCode ?? '')
  const [steps, setSteps] = useState((task?.steps ?? []).join('\n'))
  const [tests, setTests] = useState(task?.tests ?? '')
  const [doneWhen, setDoneWhen] = useState(task?.doneWhen ?? '')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const depOptions = project.tasks.map((t) => t.code).filter((c) => c !== task?.code)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    const ws = weekStart.trim() === '' ? null : Number(weekStart)
    const we = weekEnd.trim() === '' ? null : Number(weekEnd)
    const ef = effort.trim() === '' ? null : Number(effort)
    if (!code.trim()) er.code = 'Code is required'
    if (!title.trim()) er.title = 'Title is required'
    if (ws != null && (!Number.isInteger(ws) || ws < 1)) er.weekStart = 'Week must be a whole number, 1 or more'
    if (we != null && (!Number.isInteger(we) || we < 1)) er.weekEnd = 'Week must be a whole number, 1 or more'
    if (!er.weekStart && !er.weekEnd && ws != null && we != null && we < ws) er.weekEnd = 'End week must be on or after the start week'
    if (ef != null && (Number.isNaN(ef) || ef < 0)) er.effort = 'Effort must be 0 or more'
    setErrs(er)
    if (Object.keys(er).length) return
    const body = {
      code: code.trim(), title: title.trim(), phaseId: phaseId || null, workstream: workstream.trim() || null,
      dependsOn: dependsOn.filter((c) => c !== code.trim()), weekStart: ws, weekEnd: we, effortDays: ef,
      critical, twoPerson, gateCode: gateCode || null, steps: parseLines(steps), tests, doneWhen,
    }
    setBusy(true); setFormErr(null)
    const opts = {
      onSuccess: () => { setBusy(false); onDone() },
      onError: (err: unknown) => {
        setBusy(false)
        const a = toApiErr(err)
        if (a.status === 409) setErrs({ code: a.message }); else setFormErr(a.message)
      },
    }
    if (task) update.mutate({ kind: 'tasks', id: task.id, body: withoutCode(body) }, opts)
    else create.mutate({ projectId: project.id, kind: 'tasks', body }, opts)
  }

  const del = task ? () => {
    setBusy(true)
    remove.mutate({ kind: 'tasks', id: task.id }, {
      onSuccess: () => { setBusy(false); onDone() },
      onError: (err: unknown) => { setBusy(false); setFormErr(toApiErr(err).message) },
    })
  } : undefined

  return (
    <form className="ef" onSubmit={submit} noValidate>
      <CodeField value={code} onChange={setCode} error={errs.code} locked={!!task} />
      <Field label="Title" error={errs.title}>{(p) => <input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <Field label="Phase">{(p) => (
        <select {...p} value={phaseId} onChange={(e) => setPhaseId(e.target.value)}>
          <option value="">No phase</option>
          {[...project.phases].sort((a, b) => a.position - b.position).map((ph) => <option key={ph.id} value={ph.id}>{ph.name}</option>)}
        </select>)}</Field>
      <Field label="Workstream">{(p) => <input {...p} value={workstream} onChange={(e) => setWorkstream(e.target.value)} />}</Field>
      <MultiSelect legend="Depends on" options={depOptions} value={dependsOn} onChange={setDependsOn} />
      <div className="ef-row">
        <Field label="Week start" error={errs.weekStart}>{(p) => <input {...p} type="number" value={weekStart} onChange={(e) => setWeekStart(e.target.value)} />}</Field>
        <Field label="Week end" error={errs.weekEnd}>{(p) => <input {...p} type="number" value={weekEnd} onChange={(e) => setWeekEnd(e.target.value)} />}</Field>
        <Field label="Effort days" error={errs.effort}>{(p) => <input {...p} type="number" step="any" value={effort} onChange={(e) => setEffort(e.target.value)} />}</Field>
      </div>
      <label className="ef-check"><input type="checkbox" checked={critical} onChange={(e) => setCritical(e.target.checked)} />Critical path</label>
      <label className="ef-check"><input type="checkbox" checked={twoPerson} onChange={(e) => setTwoPerson(e.target.checked)} />Two-person task</label>
      <Field label="Gate">{(p) => (
        <select {...p} value={gateCode} onChange={(e) => setGateCode(e.target.value)}>
          <option value="">No gate</option>
          {project.gates.map((g) => <option key={g.id} value={g.code}>{g.code}</option>)}
        </select>)}</Field>
      <Field label="Steps (one per line)">{(p) => <textarea {...p} rows={5} value={steps} onChange={(e) => setSteps(e.target.value)} />}</Field>
      <Field label="Tests">{(p) => <textarea {...p} rows={3} value={tests} onChange={(e) => setTests(e.target.value)} />}</Field>
      <Field label="Done when">{(p) => <textarea {...p} rows={3} value={doneWhen} onChange={(e) => setDoneWhen(e.target.value)} />}</Field>
      <FormActions onCancel={onDone} onDelete={del} busy={busy} error={formErr}
        warning={task ? taskDeleteWarning(project, task.code) : undefined} />
    </form>
  )
}
