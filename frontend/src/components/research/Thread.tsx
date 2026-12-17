'use client'
import { useResearchActions, useThread } from '@/lib/hooks/useResearch'
import Composer from './Composer'
import ThreadEntry from './ThreadEntry'

export default function Thread({ taskId }: { taskId: string }) {
  const { data, isLoading } = useThread(taskId)
  const { postEntry } = useResearchActions()
  const err = postEntry.isError ? ((postEntry.error as any)?.response?.data?.message ?? 'Could not post.') : null
  const entries = [...(data ?? [])].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  return (
    <section className="thread" aria-label="Thread">
      <h4 tabIndex={-1}>Thread</h4>
      <Composer pending={postEntry.isPending} error={err}
        onSubmit={({ body, files }) => postEntry.mutateAsync({ taskId, body, images: files })} />
      {isLoading ? <p className="tmeta">Loading…</p> : entries.length === 0
        ? <p className="tmeta">No notes yet.</p>
        : <ul className="tlist">{entries.map((e) => <ThreadEntry key={e.id} entry={e} />)}</ul>}
    </section>
  )
}
