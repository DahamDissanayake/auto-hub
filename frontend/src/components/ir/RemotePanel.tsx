'use client'
import { useRef, useState } from 'react'
import { useIrActions, useIrRemotes } from '@/lib/hooks/useIr'
import IphonePanel from './IphonePanel'

const HOLD_DELAY_MS = 400
const REPEAT_MS = 150

export default function RemotePanel() {
  const { data: remotes = [] } = useIrRemotes()
  const a = useIrActions()
  const [tab, setTab] = useState('')
  const [edit, setEdit] = useState(false)
  const [iphone, setIphone] = useState(false)
  const [error, setError] = useState('')
  const hold = useRef<{ delay?: ReturnType<typeof setTimeout>; rep?: ReturnType<typeof setInterval> }>({})
  const inflight = useRef(false)
  const current = remotes.find(r => r.id === tab) ?? remotes[0]

  const fire = async (id: string) => {
    if (inflight.current) return
    inflight.current = true
    try { setError(''); await a.send.mutateAsync({ id, repeat: 1 }) }
    catch (e: any) { setError(e?.response?.data?.message ?? 'Send failed') }
    finally { inflight.current = false }
  }
  const stop = () => { clearTimeout(hold.current.delay); clearInterval(hold.current.rep) }
  const start = (id: string) => {
    stop(); fire(id)
    hold.current.delay = setTimeout(() => { hold.current.rep = setInterval(() => fire(id), REPEAT_MS) }, HOLD_DELAY_MS)
  }

  if (!remotes.length) return <p className="text-sm text-[#6b7280]">No remotes yet. Use IR Learn to record one.</p>
  if (iphone) return <IphonePanel remotes={remotes} onBack={() => setIphone(false)} />
  return (
    <div className="space-y-4">
      <div role="tablist" className="flex gap-1 flex-wrap border-b border-[#2a2a2a]">
        {remotes.map(r => (
          <button key={r.id} role="tab" aria-selected={r.id === current?.id} onClick={() => setTab(r.id)}
            className={`px-3 py-1.5 text-sm border-b-2 ${r.id === current?.id ? 'border-[#3b82f6] text-[#3b82f6]' : 'border-transparent text-[#6b7280]'}`}>{r.name}</button>
        ))}
        <button onClick={() => setIphone(true)} className="ml-auto px-2 text-xs text-[#6b7280]">iPhone</button>
        <button onClick={() => setEdit(v => !v)} className="px-2 text-xs text-[#6b7280]">{edit ? 'Done' : 'Edit'}</button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {current?.buttons.map(b => (
          <div key={b.id} className="relative">
            <button
              onPointerDown={() => !edit && start(b.id)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
              onClick={e => { if (e.detail === 0 && !edit) fire(b.id) }}
              className="w-full py-3 rounded-xl bg-[#1f2937] hover:bg-[#374151] active:bg-[#3b82f6] text-sm text-white select-none touch-none">{b.label}</button>
            {edit && (
              <button aria-label={`Delete ${b.label}`} onClick={() => a.deleteButton.mutateAsync(b.id)}
                className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#ef4444] text-white text-xs">×</button>
            )}
          </div>
        ))}
        {current && current.buttons.length === 0 && <p className="text-xs text-[#6b7280] col-span-full">No buttons recorded for this remote.</p>}
      </div>
      {edit && current && (
        <button onClick={() => a.deleteRemote.mutateAsync(current.id)} className="text-xs text-[#ef4444]">Delete remote “{current.name}”</button>
      )}
      {error && <p className="text-xs text-[#ef4444]">{error}</p>}
    </div>
  )
}
