import { MobileNavigation } from './Sidebar.jsx'
import { useEffect, useState } from 'react'

export default function TopNav({ status }) {
  const connected = status === 'ok'
  const [clock, setClock] = useState('')

  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-GB', { hour12: false }))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-line bg-bone/85 px-4 backdrop-blur-sm md:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <MobileNavigation />
        <span className="eyebrow hidden truncate sm:inline">Disaster response / control room</span>
        <span className="hidden h-3 w-px bg-line sm:inline-block" />
        <span className="hidden md:inline font-mono text-[11px] tracking-[0.1em] text-graphite">SUTRA OPS</span>
      </div>

      <div className="flex shrink-0 items-center gap-3 md:gap-5">
        <div className="flex items-center gap-2">
          <span className={`h-1.5 w-1.5 ${connected ? 'animate-pulse bg-teal' : 'bg-crimson'}`} />
          <span className="max-w-40 truncate font-mono text-[10px] uppercase tracking-[0.14em] text-graphite">
            {connected ? 'Database connected' : status === 'checking' ? 'Checking connection' : status === 'degraded' ? 'Database unavailable' : 'API unavailable'}
          </span>
        </div>
        <span className="hidden h-3 w-px bg-line sm:inline-block" />
        <span className="hidden sm:inline font-mono text-[10px] tracking-[0.12em] tabular-nums text-muted">{clock}</span>
      </div>
    </header>
  )
}
