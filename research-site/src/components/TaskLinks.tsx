import type { ResearchTask } from '@/lib/types'
import { qs, type SP } from './links'

export default function TaskLinks({ codes, tasks, sp }: { codes: string[]; tasks: ResearchTask[]; sp: SP }) {
  const byCode = new Map(tasks.map((t) => [t.code, t]))
  return (
    <div className="deps">
      {codes.filter((c) => byCode.has(c)).map((c) => (
        <a key={c} className={`lk${byCode.get(c)!.done ? ' dn' : ''}`} href={qs(sp, { task: c })}>{c}</a>
      ))}
    </div>
  )
}
