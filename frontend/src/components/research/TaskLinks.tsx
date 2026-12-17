'use client'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { ResearchTask } from '@/lib/research/types'

/** Link chips that only set ?task=<code>; the drawer is rendered elsewhere. */
export default function TaskLinks({ codes, tasks }: { codes: string[]; tasks: ResearchTask[] }) {
  const router = useRouter()
  const sp = useSearchParams()
  const pathname = usePathname()
  const byCode = new Map(tasks.map((t) => [t.code, t]))
  const open = (code: string) => {
    const p = new URLSearchParams(sp.toString())
    p.set('task', code)
    router.replace(`${pathname}?${p.toString()}`)
  }
  return (
    <div className="deps">
      {codes.filter((c) => byCode.has(c)).map((c) => (
        <button key={c} type="button" className={`lk${byCode.get(c)!.done ? ' dn' : ''}`} onClick={() => open(c)}>{c}</button>
      ))}
    </div>
  )
}
