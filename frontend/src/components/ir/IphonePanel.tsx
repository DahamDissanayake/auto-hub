'use client'
import { useState } from 'react'
import { IrRemoteInfo, useIrKey, useIrKeyActions } from '@/lib/hooks/useIr'

const STEPS = [
  'In Shortcuts, tap + and add "Get Contents of URL".',
  "Paste the button's link as the URL.",
  'Set Method to POST and add a header: X-IR-Key, with your key as the value.',
  'Add "Show Notification" with Contents of URL, so you see if a press fails.',
  'Name it, for example "AC On". That name is what you say to Siri.',
  'Add it to your Home Screen. For the next button, duplicate it and change the link and name.',
]
const field = 'flex-1 min-w-0 bg-[#111] border border-[#2a2a2a] rounded px-2 py-1 text-xs text-[#9ca3af]'
const action = 'shrink-0 px-2 py-1 rounded bg-[#1f2937] hover:bg-[#374151] text-xs text-white disabled:opacity-50'
const date = (iso: string) => new Date(iso).toLocaleString()

export default function IphonePanel({ remotes, onBack }: { remotes: IrRemoteInfo[]; onBack: () => void }) {
  const { data: status } = useIrKey()
  const { create, revoke } = useIrKeyActions()
  const [newKey, setNewKey] = useState('')
  const [copied, setCopied] = useState('')
  const [copyFailed, setCopyFailed] = useState('')
  const [error, setError] = useState('')

  const copy = async (text: string) => {
    setCopyFailed(''); setCopied('')
    try { await navigator.clipboard.writeText(text); setCopied(text) }
    catch { setCopyFailed(text) }
  }
  const createKey = async () => {
    if (status?.active && !window.confirm('Replace the key? Shortcuts using the old key will stop working.')) return
    setError('')
    try { setNewKey((await create.mutateAsync()).key) }
    catch { setError("Couldn't create the key.") }
  }
  const cancelKey = async () => {
    if (!window.confirm('Cancel the key? Your Shortcuts will stop working.')) return
    setError('')
    try { await revoke.mutateAsync(); setNewKey('') }
    catch { setError("Couldn't cancel the key. It still works.") }
  }
  const row = (text: string, label: string) => (
    <div className="space-y-1">
      <div className="flex gap-2">
        <input readOnly value={text} aria-label={label} onFocus={e => e.target.select()} className={field} />
        <button onClick={() => copy(text)} aria-label={`Copy ${label}`} className={action}>{copied === text ? 'Copied' : 'Copy'}</button>
      </div>
      {copyFailed === text && <p role="alert" className="text-xs text-[#ef4444]">{"Couldn't copy. Select the text instead."}</p>}
    </div>
  )

  return (
    <div className="space-y-5">
      <button onClick={onBack} className="text-xs text-[#6b7280] hover:text-white">‹ Back to remote</button>

      <section className="space-y-2">
        <h3 className="text-sm text-white">Secret key</h3>
        <p className="text-xs text-[#6b7280]">It can only press IR buttons, nothing else in AutoHub.</p>
        {status?.active && status.createdAt && (
          <p className="text-xs text-[#9ca3af]">
            Created {date(status.createdAt)}. {status.lastUsedAt ? `Last used ${date(status.lastUsedAt)}.` : 'Never used.'}
          </p>
        )}
        {newKey && (
          <>
            {row(newKey, 'key')}
            <p className="text-xs text-[#f59e0b]">{"Copy this now. It won't be shown again."}</p>
          </>
        )}
        {status && (
          <div className="flex gap-2">
            <button onClick={createKey} disabled={create.isPending} className={action}>{status.active ? 'Replace key' : 'Create key'}</button>
            {status.active && <button onClick={cancelKey} disabled={revoke.isPending} className={action}>Cancel key</button>}
          </div>
        )}
        {error && <p role="alert" className="text-xs text-[#ef4444]">{error}</p>}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm text-white">Button links</h3>
        {window.location.protocol !== 'https:' && (
          <p className="text-xs text-[#f59e0b]">Open AutoHub at its public https address before copying links.</p>
        )}
        {remotes.flatMap(r => r.buttons.map(b => (
          <div key={b.id} className="space-y-1">
            <p className="text-xs text-white">{`${r.name} ${b.label}`}</p>
            {row(`${window.location.origin}/api/public/ir/buttons/${b.id}/press`, `link for ${r.name} ${b.label}`)}
          </div>
        )))}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm text-white">Add a button to your iPhone</h3>
        <ol className="list-decimal pl-4 space-y-1 text-xs text-[#9ca3af]">
          {STEPS.map(s => <li key={s}>{s}</li>)}
        </ol>
      </section>
    </div>
  )
}
