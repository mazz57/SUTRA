const badgeTones = {
  neutral: 'border-line bg-bone text-muted',
  ink:     'border-ink bg-ink text-paper',
  teal:    'border-teal/25 bg-teal-soft text-teal',
  amber:   'border-amber/30 bg-amber-soft text-amber',
  crimson: 'border-crimson/25 bg-crimson-soft text-crimson',
  signal:  'border-signal/30 bg-signal-soft text-signal',
}

const statusTones = {
  ACTIVE:    'crimson',
  CONTAINED: 'amber',
  CLOSED:    'neutral',
  OPTIMAL:   'teal',
  FEASIBLE:  'teal',
  INFEASIBLE:'crimson',
  UNKNOWN:   'neutral',
}

const priorityTones = {
  CRITICAL: 'crimson',
  HIGH:     'amber',
  MEDIUM:   'teal',
  LOW:      'neutral',
}

export function Badge({ tone = 'neutral', className = '', children }) {
  return (
    <span className={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.08em] ${badgeTones[tone] || badgeTones.neutral} ${className}`}>
      {children}
    </span>
  )
}

export function StatusBadge({ status }) {
  return <Badge tone={statusTones[status] || 'neutral'}>{status || 'UNKNOWN'}</Badge>
}

export function PriorityBadge({ priority }) {
  return <Badge tone={priorityTones[priority] || 'neutral'}>{priority || 'LOW'}</Badge>
}

export function Panel({ className = '', children }) {
  return <section className={`panel-card ${className}`}>{children}</section>
}

export function PanelHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        {title && <h2 className="mt-1 font-display text-xl leading-none tracking-tight text-ink">{title}</h2>}
        {description && <p className="mt-1.5 text-xs leading-relaxed text-graphite">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function StatGrid({ columns = 4, className = '', children }) {
  const cols = {
    2: 'grid-cols-2',
    3: 'grid-cols-2 sm:grid-cols-3',
    4: 'grid-cols-2 lg:grid-cols-4',
  }[columns] || 'grid-cols-2 lg:grid-cols-4'
  return <div className={`grid gap-px border border-line bg-line ${cols} ${className}`}>{children}</div>
}

export function Stat({ label, value, sub, tone = 'ink' }) {
  const valueTone = {
    ink:     'text-ink',
    teal:    'text-teal',
    crimson: 'text-crimson',
    amber:   'text-amber',
    muted:   'text-muted',
  }[tone] || 'text-ink'
  return (
    <div className="bg-paper px-4 py-4">
      <p className="eyebrow">{label}</p>
      <p className={`mt-2 font-display text-3xl leading-none tracking-tight tabular-nums ${valueTone}`}>{value}</p>
      {sub && <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">{sub}</p>}
    </div>
  )
}

export function Progress({ value = 0, tone = 'teal', className = '' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0))
  const tones = { teal: 'bg-teal', amber: 'bg-amber', crimson: 'bg-crimson', signal: 'bg-signal', ink: 'bg-ink' }
  return (
    <div className={`h-1.5 w-full overflow-hidden bg-line/70 ${className}`}>
      <div className={`h-full ${tones[tone] || tones.teal}`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <span className="flex h-9 w-9 items-center justify-center border border-line font-mono text-xs text-muted">∅</span>
      <p className="mt-1 text-sm font-medium text-ink">{title}</p>
      {description && <p className="max-w-sm text-xs leading-relaxed text-graphite">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex items-center gap-3 px-5 py-4 text-xs text-graphite">
      <span className="h-1.5 w-1.5 animate-pulse bg-signal" />
      <span className="font-mono uppercase tracking-[0.1em]">{label}</span>
    </div>
  )
}

export function ErrorNote({ children }) {
  return (
    <div role="alert" className="border border-crimson/25 bg-crimson-soft px-4 py-3 text-xs text-crimson">
      {children}
    </div>
  )
}

export function InfoNote({ children }) {
  return (
    <div className="border border-line bg-bone px-4 py-3 text-xs leading-relaxed text-graphite">
      {children}
    </div>
  )
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 border-b border-line">
      {tabs.map((tab) => {
        const isActive = tab.id === active
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`-mb-px border-b-2 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors ${
              isActive
                ? 'border-signal text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

export function Th({ align = 'left', children }) {
  return <th className={align === 'right' ? 'text-right' : 'text-left'}>{children}</th>
}
