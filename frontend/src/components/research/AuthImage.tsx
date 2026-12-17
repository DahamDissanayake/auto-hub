'use client'
import { useEffect, useState } from 'react'
import api from '@/lib/api'

export default function AuthImage({ imageId, alt, className }: { imageId: string; alt: string; className?: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    api.get(`/api/research/images/${imageId}`, { responseType: 'blob' })
      .then((r) => {
        if (cancelled) return
        url = URL.createObjectURL(r.data as Blob)
        setSrc(url)
      })
      .catch(() => { if (!cancelled) setFailed(true) })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [imageId])
  if (failed) return <span role="img" aria-label="Image failed to load" className="img-broken">Image failed to load</span>
  if (!src) return null
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className={className} />
}
