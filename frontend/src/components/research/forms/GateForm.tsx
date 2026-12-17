'use client'
import { useState, type FormEvent } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail, ResearchGate } from '@/lib/research/types'
import { CodeField, Field, FormActions, MultiSelect, gateDeleteWarning, toApiErr, withoutCode } from './common'

export default function GateForm({ project, gate, onDone }: { project: ProjectDetail; gate?: ResearchGate; onDone: () => void }) {
  const { create, update, remove } = useResearchActions()
  const [code, setCode] = useState(gate?.code ?? '')
  const [name, setName] = useState(gate?.name ?? '')
  const [date, setDate] = useState(gate?.date ? gate.date.slice(0, 10) : '')
  const [pass, setPass] = useState(gate?.passCriteria ?? '')
  const [fallback, setFallback] = useState(gate?.fallback ?? '')
  const [taskCodes, setTaskCodes] = useState<string[]>(gate?.taskCodes ?? [])
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const opts = {
    onSuccess: () => { setBusy(false); onDone() },
    onError: (err: unknown) => {
      setBusy(false)
      const a = toApiErr(err)
      if (a.status === 409) setErrs({ code: a.message }); else setFormErr(a.message)
    },
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (!code.trim()) er.code = 'Code is required'
    if (!name.trim()) er.name = 'Name is required'
    setErrs(er)
    if (Object.keys(er).length) return
    const body = { code: code.trim(), name: name.trim(), date: date || null, passCriteria: pass, fallback, taskCodes }
    setBusy(true); setFormErr(null)
    if (gate) update.mutate({ kind: 'gates', id: gate.id, body: withoutCode(body) }, opts)
    else create.mutate({ projectId: project.id, kind: 'gates', body }, opts)
  }
  const del = gate ? () => { setBusy(true); remove.mutate({ kind: 'gates', id: gate.id }, { ...opts, onError: (e: unknown) => { setBusy(false); setFormErr(toApiErr(e).message) } }) } : undefined
  return (
    <form className="ef" onSubmit={submit} noValidate>
      <CodeField value={code} onChange={setCode} error={errs.code} locked={!!gate} />
      <Field label="Name" error={errs.name}>{(p) => <input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="Date">{(p) => <input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      <Field label="Pass criteria">{(p) => <textarea {...p} rows={3} value={pass} onChange={(e) => setPass(e.target.value)} />}</Field>
      <Field label="Fallback">{(p) => <textarea {...p} rows={3} value={fallback} onChange={(e) => setFallback(e.target.value)} />}</Field>
      <MultiSelect legend="Tasks" options={project.tasks.map((t) => t.code)} value={taskCodes} onChange={setTaskCodes} />
      <FormActions onCancel={onDone} onDelete={del} busy={busy} error={formErr} warning={gate ? gateDeleteWarning(project, gate.code) : undefined} />
    </form>
  )
}
