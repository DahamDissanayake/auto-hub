'use client'
import { useState } from 'react'
import { useIrActions, useIrRemotes } from '@/lib/hooks/useIr'

function errorText(e: any): string {
  const s = e?.response?.status
  if (s === 408) return 'No signal received. Point the remote at the receiver and press a button right after clicking Learn.'
  if (s === 409) return 'IR device is busy, try again in a moment.'
  if (s === 503) return 'IR hardware unavailable (check ir-ctl and /dev/lirc devices).'
  return e?.response?.data?.message ?? 'Something went wrong.'
}

export default function LearnPanel() {
  const { data: remotes = [] } = useIrRemotes()
  const a = useIrActions()
  const [remoteId, setRemoteId] = useState('')
  const [newRemote, setNewRemote] = useState('')
  const [label, setLabel] = useState('')
  const [capture, setCapture] = useState<number[] | null>(null)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const selected = remoteId || remotes[0]?.id || ''

  const learn = async () => {
    setMsg(null); setCapture(null)
    try {
      const { timings } = await a.learn.mutateAsync()
      setCapture(timings)
      setMsg({ kind: 'ok', text: `Captured ${timings.length} pulses. Name it and save.` })
    } catch (e) { setMsg({ kind: 'err', text: errorText(e) }) }
  }

  const addRemote = async () => {
    try {
      const r = await a.createRemote.mutateAsync(newRemote.trim())
      setRemoteId(r.id); setNewRemote('')
    } catch (e) { setMsg({ kind: 'err', text: errorText(e) }) }
  }

  const save = async () => {
    if (!capture) return
    try {
      await a.saveButton.mutateAsync({ remoteId: selected, label: label.trim(), timings: capture })
      setMsg({ kind: 'ok', text: `Saved "${label.trim()}".` }); setCapture(null); setLabel('')
    } catch (e) { setMsg({ kind: 'err', text: errorText(e) }) }
  }

  const input = 'bg-[#0f0f0f] border border-[#2a2a2a] text-[#f1f1f1] text-sm rounded-md px-3 py-1.5 focus:outline-none focus:border-[#3b82f6]'
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input aria-label="New remote name" placeholder="New remote (e.g. Living room TV)" value={newRemote}
          onChange={e => setNewRemote(e.target.value)} className={`${input} flex-1`} />
        <button onClick={addRemote} disabled={!newRemote.trim()}
          className="px-3 py-1.5 text-xs border border-[#2a2a2a] text-[#9ca3af] rounded-lg disabled:opacity-40">Add remote</button>
      </div>
      <select aria-label="Remote" value={selected} onChange={e => setRemoteId(e.target.value)} className={`${input} w-full`}>
        {remotes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      <input aria-label="Button name" placeholder="Button name (e.g. Power)" value={label}
        onChange={e => setLabel(e.target.value)} className={`${input} w-full`} />
      <div className="flex gap-2">
        <button onClick={learn} disabled={a.learn.isPending}
          className="px-3 py-1.5 text-xs font-medium bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] disabled:opacity-50">
          {a.learn.isPending ? 'Listening… press the button now' : 'Learn signal'}
        </button>
        <button onClick={save} disabled={!capture || !label.trim() || !selected}
          className="px-3 py-1.5 text-xs font-medium bg-[#22c55e] text-white rounded-lg disabled:opacity-40">Save</button>
      </div>
      {msg && <p className={`text-xs ${msg.kind === 'err' ? 'text-[#ef4444]' : 'text-[#22c55e]'}`}>{msg.text}</p>}
    </div>
  )
}
