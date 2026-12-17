import { qs, type SP } from './links'

export const TAB_LABELS = { timeline: 'Timeline', tasks: 'Tasks', gates: 'Gates', decisions: 'Decisions', suites: 'Test suites' } as const
export type TabId = keyof typeof TAB_LABELS
export const TAB_IDS = Object.keys(TAB_LABELS) as TabId[]

export default function Tabs({ active, sp }: { active: TabId; sp?: SP }) {
  return (
    <nav className="nav">
      <div className="wrap">
        <div className="scroll" role="tablist">
          {TAB_IDS.map((t) => (
            <a key={t} role="tab" id={`rs-tab-${t}`} aria-controls="rs-tabpanel" aria-selected={t === active}
              href={sp ? qs({ tab: t, ...(sp.task ? { task: sp.task } : {}) }, {}) : `?tab=${t}`}
              style={t === active ? { color: 'var(--ink)', background: 'var(--c2)' } : undefined}>{TAB_LABELS[t]}</a>
          ))}
        </div>
      </div>
    </nav>
  )
}
