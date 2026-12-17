import type { ReactNode } from 'react'
import './board.css'

export const metadata = { title: 'Research', robots: { index: false } }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#000' }}><div className="rs">{children}</div></body>
    </html>
  )
}
