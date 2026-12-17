'use client'
import { useState } from 'react'
import { useResearchActions } from '@/lib/hooks/useResearch'
import type { ProjectDetail } from '@/lib/research/types'
import { errMsg } from './settingsUtil'

export default function DomainsSection({ project }: { project: ProjectDetail }) {
  const { addDomain, removeDomain } = useResearchActions()
  const [host, setHost] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [added, setAdded] = useState<string | null>(null)

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!host.trim()) return setErr('Hostname is required')
    try {
      const saved = (await addDomain.mutateAsync({ id: project.id, hostname: host.trim() })) as { hostname?: string }
      setAdded(saved?.hostname ?? null); setHost(''); setErr(null)
    } catch (x) { setErr(errMsg(x)); setAdded(null) }
  }
  async function remove(did: string) {
    try { await removeDomain.mutateAsync({ id: project.id, did }); setErr(null) } catch (x) { setErr(errMsg(x)) }
  }
  return (
    <section className="rs-card set-sec">
      <h3>Subdomains</h3>
      <p className="rs-muted set-note">
        Adding a hostname here only records it. You must add the DNS record, the Cloudflare tunnel public hostname
        and the Coolify domain for the <code>research-site</code> service by hand.
      </p>
      <ul className="set-list">
        {project.domains.map((d) => (
          <li key={d.id}>
            <span className="rs-mono">{d.hostname}</span>
            <button type="button" className="set-btn" aria-label={`Remove ${d.hostname}`} disabled={removeDomain.isPending} onClick={() => remove(d.id)}>Remove</button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="set-row">
        <label>Hostname<input value={host} onChange={(e) => setHost(e.target.value)} placeholder="research.example.com" /></label>
        <button type="submit" className="set-btn" disabled={addDomain.isPending}>Add subdomain</button>
      </form>
      {added && <p role="status" className="set-ok">Added <span className="rs-mono">{added}</span></p>}
      {err && <p role="alert" className="set-err">{err}</p>}
    </section>
  )
}
