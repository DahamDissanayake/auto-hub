import { Suspense } from 'react'
import ResearchApp from '@/components/research/ResearchApp'

export default function ResearchPage() {
  return (
    <Suspense fallback={<div className="p-6" style={{ color: '#a6a6a6' }}>Loading...</div>}>
      <ResearchApp />
    </Suspense>
  )
}
