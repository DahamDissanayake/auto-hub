'use client'
import { useState, type FormEvent } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail, ResearchPhase } from '@/lib/research/types'
import { Field, FormActions, toApiErr } from './common'

export default function PhaseForm({ project, phase, onDone }: { project: ProjectDetail; phase?: ResearchPhase; onDone: () => void }) {
  const { create, update, remove } = useResearchActions()
  const [name, setName] = useState(phase?.name ?? '')
  const [week, setWeek] = useState(phase?.week ?? '')
  const [lede, setLede] = useState(phase?.lede ?? '')
  const [gateCode, setGateCode] = useState(phase?.gateCode ?? '')
  const [position, setPosition] = useState(String(phase?.position ?? project.phases.length + 1))
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fail = (e: unknown) => { setBusy(false); setFormErr(toApiErr(e).message) }
  const opts = { onSuccess: () => { setBusy(false); onDone() }, onError: fail }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    const pos = Number(position)
    if (!name.trim()) er.name = 'Name is required'
    if (!Number.isInteger(pos) || pos < 0) er.position = 'Position must be a whole number, 0 or more'
    setErrs(er)
    if (Object.keys(er).length) return
    const body = { name: name.trim(), week: week.trim() || null, lede, gateCode: gateCode || null, position: pos }
    setBusy(true); setFormErr(null)
    if (phase) update.mutate({ kind: 'phases', id: phase.id, body }, opts)
    else create.mutate({ projectId: project.id, kind: 'phases', body }, opts)
  }
  const del = phase ? () => { setBusy(true); remove.mutate({ kind: 'phases', id: phase.id }, opts) } : undefined
  return (
    <form className="ef" onSubmit={submit} noValidate>
      <Field label="Name" error={errs.name}>{(p) => <input {...p} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <Field label="Week label">{(p) => <input {...p} value={week} onChange={(e) => setWeek(e.target.value)} />}</Field>
      <Field label="Summary">{(p) => <textarea {...p} rows={3} value={lede} onChange={(e) => setLede(e.target.value)} />}</Field>
      <Field label="Gate">{(p) => (
        <select {...p} value={gateCode} onChange={(e) => setGateCode(e.target.value)}>
          <option value="">No gate</option>
          {project.gates.map((g) => <option key={g.id} value={g.code}>{g.code}</option>)}
        </select>)}</Field>
      <Field label="Position" error={errs.position}>{(p) => <input {...p} type="number" value={position} onChange={(e) => setPosition(e.target.value)} />}</Field>
      <FormActions onCancel={onDone} onDelete={del} busy={busy} error={formErr}
        warning={phase ? `Delete phase ${phase.name}? Its ${project.tasks.filter((t) => t.phaseId === phase.id).length} task(s) become unphased.` : undefined} />
    </form>
  )
}
