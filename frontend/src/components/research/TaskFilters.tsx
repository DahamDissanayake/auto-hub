'use client'
export type ReadyFilter = 'all' | 'ready' | 'waiting'
export interface Filters { ready: ReadyFilter; stream: string; critical: boolean; q: string }

export default function TaskFilters({ filters, onChange, streams }: {
  filters: Filters; onChange: (f: Filters) => void; streams: string[]
}) {
  const set = (p: Partial<Filters>) => onChange({ ...filters, ...p })
  const seg = (items: [string, string][], cur: string, on: (v: string) => void, label: string) => (
    <div className="seg" role="group" aria-label={label}>
      {items.map(([v, l]) => <button key={v} type="button" aria-pressed={cur === v} onClick={() => on(v)}>{l}</button>)}
    </div>
  )
  return (
    <div className="filters">
      {seg([['all', 'All'], ['ready', 'Ready now'], ['waiting', 'Waiting']], filters.ready, (v) => set({ ready: v as ReadyFilter }), 'Status')}
      {streams.length > 0 && seg([['', 'All streams'], ...streams.map((s) => [s, s] as [string, string])], filters.stream, (v) => set({ stream: v }), 'Workstream')}
      <button type="button" className="fbtn" aria-pressed={filters.critical} onClick={() => set({ critical: !filters.critical })}>Critical path only</button>
      <input type="search" className="search" placeholder="Search tasks, steps, codes" aria-label="Search tasks"
        value={filters.q} onChange={(e) => set({ q: e.target.value })} />
    </div>
  )
}
