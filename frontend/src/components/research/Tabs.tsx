'use client'
import { TAB_LABELS, type TabId } from './tabPanels'

export const TAB_IDS = Object.keys(TAB_LABELS) as TabId[]

export default function Tabs({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  return (
    <nav className="nav">
      <div className="wrap">
        <div className="scroll" role="tablist">
          {TAB_IDS.map((t) => (
            <a key={t} role="tab" id={`rs-tab-${t}`} aria-controls="rs-tabpanel" aria-selected={t === active} href={`?tab=${t}`}
              style={t === active ? { color: 'var(--ink)', background: 'var(--c2)' } : undefined}
              onClick={(e) => { e.preventDefault(); onChange(t) }}>{TAB_LABELS[t]}</a>
          ))}
        </div>
      </div>
    </nav>
  )
}
