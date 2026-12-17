'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { ProjectDetail } from '@/lib/research/types'
import { dayNum, isMilestone, layoutBars, todayNum } from './timelineLayout'

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const fmt = (day: number) => { const d = new Date(day * 864e5); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}` }
const pct = (v: number) => `${Math.min(100, Math.max(0, v)).toFixed(2)}%`

export default function TimelineTab({ project }: { project: ProjectDetail }) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const open = (code: string) => {
    const p = new URLSearchParams(sp.toString())
    p.set('task', code)
    router.replace(`${pathname}?${p.toString()}`)
  }

  const weeks = Math.max(project.stats.totalWeeks || 0, 0)
  if (project.tasks.length === 0 || weeks === 0) {
    return <div className="rs-muted p-6">No tasks yet. Add tasks to see the timeline.</div>
  }
  const start = dayNum(project.startDate)
  const days = weeks * 7
  const bars = new Map(layoutBars(project.tasks, weeks).map((b) => [b.code, b]))
  const phases = [...project.phases].sort((a, b) => a.position - b.position)
  const groups = phases.map((p) => ({ name: p.name, pos: p.position, tasks: project.tasks.filter((t) => t.phaseId === p.id) }))
  const orphan = project.tasks.filter((t) => !phases.some((p) => p.id === t.phaseId))
  if (orphan.length) groups.push({ name: 'Unphased', pos: 0, tasks: orphan })

  const markers: { key: string; label: string; x: number; cls: string; top?: number }[] = []
  if (start != null) {
    for (const g of project.gates) {
      const d = dayNum(g.date)
      if (d == null) continue
      const f = d - start
      if (f < 0 || f > days) continue
      markers.push({ key: `g-${g.code}`, label: g.code, x: ((f + 1) / days) * 100, cls: '' })
    }
    const dl = dayNum(project.deadlineDate)
    if (dl != null && dl - start >= 0 && dl - start <= days)
      markers.push({ key: 'dl', label: project.deadlineLabel || 'Deadline', x: ((dl - start) / days) * 100, cls: 'ir' })
    const tf = todayNum() - start
    if (tf >= 0 && tf <= days) markers.push({ key: 'td', label: 'today', x: ((tf + 0.5) / days) * 100, cls: 'td', top: 62 })
  }

  return (
    <div className="p-6">
      <div className="legend">
        <span><i />to do</span>
        <span><i style={{ background: 'var(--acc)' }} />critical path</span>
        <span><i style={{ background: 'var(--ink)' }} />done</span>
        <span><i style={{ width: 2, height: 16, borderRadius: 0, background: 'var(--ink)' }} />today</span>
      </div>
      <div className="tl-scroll">
        <div className="tl">
          <div className="tl-row tl-head">
            <div />
            <div className="tl-wk" style={{ gridTemplateColumns: `repeat(${weeks}, minmax(0, 1fr))` }}>
              {Array.from({ length: weeks }, (_, w) => (
                <span key={w}><b>W{w + 1}</b>{start != null ? fmt(start + w * 7) : ''}</span>
              ))}
            </div>
          </div>
          {groups.map((g) => (
            <div key={g.name + g.pos} style={{ display: 'contents' }}>
              <div className="tl-row"><div className="tl-ph">Phase {g.pos} · {g.name}</div></div>
              {g.tasks.map((t) => {
                const b = bars.get(t.code)
                const cls = 'tl-bar' + (t.done ? ' dn' : t.critical ? ' cr' : '') + (isMilestone(t) ? ' ms' : '')
                return (
                  <div className="tl-row" key={t.code}>
                    <button type="button" className="tl-lab" title={`${t.code} ${t.title}`} onClick={() => open(t.code)}>
                      <b>{t.code}</b>{t.title}
                    </button>
                    <div className="tl-trk" style={{ backgroundSize: `calc(100% / ${weeks}) 100%` }}>
                      {b && (
                        <button type="button" className={cls} onClick={() => open(t.code)}
                          aria-label={`${t.code} ${t.title}, weeks ${t.weekStart} to ${t.weekEnd}`}
                          style={{ left: `${b.leftPct.toFixed(3)}%`, width: `${b.widthPct.toFixed(3)}%` }} />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
          <div className="tl-ov">
            {markers.map((m) => (
              <div key={m.key} style={{ display: 'contents' }}>
                <i className={m.cls} style={{ left: pct(m.x) }} />
                <em className={m.cls} style={{ left: pct(m.x), ...(m.top ? { top: m.top } : {}) }}>{m.label}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
