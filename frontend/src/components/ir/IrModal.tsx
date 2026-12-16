'use client'
import LearnPanel from './LearnPanel'
import RemotePanel from './RemotePanel'

export const IR_SLUGS = ['ir-learn', 'ir-remote']

export default function IrModal({ slug, title, onClose }: { slug: string; title: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-5 w-full max-w-lg max-h-[85vh] overflow-auto"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center mb-4">
          <h2 className="text-white font-semibold text-sm flex-1">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-[#6b7280] hover:text-white">✕</button>
        </div>
        {slug === 'ir-learn' ? <LearnPanel /> : <RemotePanel />}
      </div>
    </div>
  )
}
