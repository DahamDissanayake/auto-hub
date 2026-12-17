'use client'
import { useState, type FormEvent } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail, ResearchSuite } from '@/lib/research/types'
import { CodeField, Field, FormActions, refDeleteWarning, toApiErr, withoutCode } from './common'

export default function SuiteForm({ project, suite, onDone }: { project: ProjectDetail; suite?: ResearchSuite; onDone: () => void }) {
  const { create, update, remove } = useResearchActions()
  const [code, setCode] = useState(suite?.code ?? '')
  const [title, setTitle] = useState(suite?.title ?? '')
  const [covers, setCovers] = useState(suite?.covers ?? '')
  const [measured, setMeasured] = useState(suite?.measured ?? '')
  const [passLine, setPassLine] = useState(suite?.passLine ?? '')
  const [runs, setRuns] = useState(suite?.runs ?? '')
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
    const body = { code: code.trim(), title: title.trim(), covers, measured, passLine, runs }
    setBusy(true); setFormErr(null)
    if (suite) update.mutate({ kind: 'suites', id: suite.id, body: withoutCode(body) }, opts)
    else create.mutate({ projectId: project.id, kind: 'suites', body }, opts)
  }
  const del = suite ? () => { setBusy(true); remove.mutate({ kind: 'suites', id: suite.id }, { ...opts, onError: (e: unknown) => { setBusy(false); setFormErr(toApiErr(e).message) } }) } : undefined
  return (
    <form className="ef" onSubmit={submit} noValidate>
      <CodeField value={code} onChange={setCode} error={errs.code} locked={!!suite} />
      <Field label="Title" error={errs.title}>{(p) => <input {...p} value={title} onChange={(e) => setTitle(e.target.value)} />}</Field>
      <Field label="Covers">{(p) => <textarea {...p} rows={2} value={covers} onChange={(e) => setCovers(e.target.value)} />}</Field>
      <Field label="How measured">{(p) => <textarea {...p} rows={2} value={measured} onChange={(e) => setMeasured(e.target.value)} />}</Field>
      <Field label="Pass line">{(p) => <textarea {...p} rows={2} value={passLine} onChange={(e) => setPassLine(e.target.value)} />}</Field>
      <Field label="When it runs">{(p) => <textarea {...p} rows={2} value={runs} onChange={(e) => setRuns(e.target.value)} />}</Field>
      <FormActions onCancel={onDone} onDelete={del} busy={busy} error={formErr} warning={suite ? refDeleteWarning(project, 'suite', suite.code) : undefined} />
    </form>
  )
}
