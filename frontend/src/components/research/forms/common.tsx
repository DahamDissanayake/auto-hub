'use client'
import { useId, useState, type ReactNode } from 'react'

export const parseLines = (s: string): string[] => s.split('\n').map((x) => x.trim()).filter(Boolean)

export interface ApiErr { status?: number; message: string }
export function toApiErr(e: unknown): ApiErr {
  const r = (e as { response?: { status?: number; data?: { message?: string | string[] } } })?.response
  const m = r?.data?.message
  return { status: r?.status, message: Array.isArray(m) ? m.join(', ') : m || (e as Error)?.message || 'Request failed' }
}

export function Field({ label, error, children }: { label: string; error?: string | null; children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  return (
    <div className="ef-field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-err` : undefined })}
      {error && <p className="ef-err" id={`${id}-err`} role="alert">{error}</p>}
    </div>
  )
}

export function FormActions({ onCancel, onDelete, warning, busy, error }: {
  onCancel: () => void; onDelete?: () => void; warning?: string; busy?: boolean; error?: string | null
}) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="ef-actions">
      {error && <p className="ef-err" role="alert">{error}</p>}
      {confirming ? (
        <div className="ef-confirm" role="group" aria-label="Confirm delete">
          <p>{warning || 'Delete this item?'}</p>
          <button type="button" className="ef-danger" onClick={onDelete} disabled={busy}>Confirm delete</button>
          <button type="button" onClick={() => setConfirming(false)}>Keep</button>
        </div>
      ) : (
        <>
          <button type="submit" className="ef-primary" disabled={busy}>Save</button>
          <button type="button" onClick={onCancel}>Cancel</button>
          {onDelete && <button type="button" className="ef-danger" onClick={() => setConfirming(true)}>Delete</button>}
        </>
      )}
    </div>
  )
}

/** Multi-select as a checkbox group. */
export function MultiSelect({ legend, options, value, onChange }: { legend: string; options: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="ef-multi">
      <legend>{legend}</legend>
      {options.length === 0 && <span className="rs-muted">None available</span>}
      {options.map((o) => (
        <label key={o}><input type="checkbox" checked={value.includes(o)}
          onChange={(e) => onChange(e.target.checked ? [...value, o] : value.filter((x) => x !== o))} />{o}</label>
      ))}
    </fieldset>
  )
}
