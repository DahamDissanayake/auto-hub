'use client'
import { useState, type FormEvent } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail, ResearchDecision } from '@/lib/research/types'
import { CodeField, Field, FormActions, MultiSelect, parseLines, refDeleteWarning, toApiErr, withoutCode } from './common'

export default function DecisionForm({ project, decision, onDone }: { project: ProjectDetail; decision?: ResearchDecision; onDone: () => void }) {
  const { create, update, remove } = useResearchActions()
  const [code, setCode] = useState(decision?.code ?? '')
  const [title, setTitle] = useState(decision?.title ?? '')
  const [options, setOptions] = useState((decision?.options ?? []).join('\n'))
  const [measure, setMeasure] = useState(decision?.measure ?? '')
  const [pickRule, setPickRule] = useState(decision?.pickRule ?? '')
  const [taskCodes, setTaskCodes] = useState<string[]>(decision?.taskCodes ?? [])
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
    if (!title.trim()) er.title = 'Title is required'
    setErrs(er)
    if (Object.keys(er).length) return
    const body = { code: code.trim(), title: title.trim(), options: parseLines(options), measure, pickRule, taskCodes }
    setBusy(true); setFormErr(null)
    if (decision) update.mutate({ kind: 'decisions', id: decision.id, body: withoutCode(body) }, opts)
    else create.mutate({ projectId: project.id, kind: 'decisions', body }, opts)
  }
  const del = decision ? () => { setBusy(true); remove.mutate({ kind: 'decisions', id: decision.id }, { ...opts, onError: (e: unknown) => { setBusy(false); setFormErr(toApiErr(e).message) } }) } : undefined
  return (
    <form className="ef" onSubmit={submit} noValidate>
      <CodeField value={code} onChange={setCode} error={errs.code} locked={!!decision} />
      <Field label="Title" error={errs.title}>{(p) => <input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <Field label="Options (one per line)">{(p) => <textarea {...p} rows={4} value={options} onChange={(e) => setOptions(e.target.value)} />}</Field>
      <Field label="How to compare">{(p) => <textarea {...p} rows={2} value={measure} onChange={(e) => setMeasure(e.target.value)} />}</Field>
      <Field label="Pick rule">{(p) => <textarea {...p} rows={2} value={pickRule} onChange={(e) => setPickRule(e.target.value)} />}</Field>
      <MultiSelect legend="Decided in" options={project.tasks.map((t) => t.code)} value={taskCodes} onChange={setTaskCodes} />
      <FormActions onCancel={onDone} onDelete={del} busy={busy} error={formErr} warning={decision ? refDeleteWarning(project, 'decision', decision.code) : undefined} />
    </form>
  )
}
