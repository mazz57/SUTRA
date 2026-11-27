import { Link } from 'react-router-dom'
import {
  DISASTER, SHELTERS, WAREHOUSES, RESOURCES, TOTALS,
  ALLOCATION_RUN, UNMET_DEMANDS,
} from '../lib/demo-data.js'

const priorityTone = {
  CRITICAL: 'border-crimson/30 bg-crimson-soft text-crimson',
  HIGH:     'border-amber/30 bg-amber-soft text-amber',
  MEDIUM:   'border-teal/25 bg-teal-soft text-teal',
  LOW:      'border-line bg-bone text-muted',
}

const stats = [
  { label: 'Active disasters', value: '01',                                          sub: 'Flood · Bay of Bengal' },
  { label: 'Shelters online',  value: String(SHELTERS.length).padStart(2, '0'),       sub: `${TOTALS.population.toLocaleString()} people sheltered` },
  { label: 'Warehouses',       value: String(WAREHOUSES.length).padStart(2, '0'),     sub: `${TOTALS.inventoryUnits.toLocaleString()} units in stock` },
  { label: 'Resource classes', value: String(RESOURCES.length).padStart(2, '0'),      sub: 'Water · food · medical' },
]

const actions = [
  { label: 'Disaster file', to: '/disasters' },
  { label: 'Map network',   to: '/map' },
  { label: 'Run simulation', to: '/simulation' },
  { label: 'Analytics',     to: '/analytics' },
]

function shortDate(iso) {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function Dashboard() {
  const totalDemand = TOTALS.demandUnits
  const totalUnmet  = UNMET_DEMANDS.reduce((sum, item) => sum + item.unmet, 0)
  const score       = ALLOCATION_RUN.objectiveValue

  return (
    <div>
      <section className="border-b border-line bg-paper">
        <div className="grid divide-y divide-line lg:grid-cols-[1.55fr_1fr] lg:divide-x lg:divide-y-0">
          <div className="px-6 py-8 lg:px-10 lg:py-10">
            <div className="flex flex-wrap items-center gap-3">
              <span className="tag border-crimson/30 bg-crimson-soft text-crimson">Active incident</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                {DISASTER.disasterType} · {DISASTER.status} · {DISASTER.id.toUpperCase()}
              </span>
            </div>

            <h1 className="mt-6 font-display text-[2.75rem] leading-[0.98] tracking-tight text-ink sm:text-5xl lg:text-[4rem]">
              Coastal Flood
              <span className="mt-1 block italic text-graphite">Bay of Bengal Surge</span>
            </h1>

            <p className="mt-5 max-w-lg text-sm leading-relaxed text-graphite">
              {DISASTER.description}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span className="text-graphite">{DISASTER.location}</span>
              <span className="text-line">/</span>
              <span>Opened {shortDate(DISASTER.createdAt)}</span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 px-6 py-8 lg:px-8 lg:py-10">
            <div className="flex items-start justify-between gap-4">
              <p className="eyebrow">Priority-weighted fulfilment</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                CP-SAT · {ALLOCATION_RUN.executionTimeMs} ms
              </p>
            </div>

            <div>
              <div className="flex items-end gap-1">
                <span className="font-display text-7xl leading-none tracking-tight text-ink lg:text-8xl">
                  {score}
                </span>
                <span className="mb-2 font-display text-3xl leading-none text-muted">%</span>
              </div>

              <div className="mt-5 h-1.5 w-full bg-line">
                <div className="h-full bg-teal" style={{ width: `${score}%` }} />
              </div>

              <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
                <div>
                  <dt className="eyebrow">Demanded</dt>
                  <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-ink">
                    {totalDemand.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow">Unmet</dt>
                  <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-crimson">
                    {totalUnmet.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="eyebrow">Shelters</dt>
                  <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-ink">
                    {String(SHELTERS.length).padStart(2, '0')}
                  </dd>
                </div>
              </dl>
            </div>

            <Link
              to="/allocation"
              className="group flex items-center justify-between border-t border-line pt-4 font-mono text-[10px] uppercase tracking-[0.14em] text-ink"
            >
              <span>Open latest allocation run</span>
              <span aria-hidden className="text-signal transition-transform group-hover:translate-x-1">→</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px border-b border-line bg-line lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-paper px-5 py-5">
            <p className="eyebrow">{stat.label}</p>
            <p className="mt-2 font-display text-4xl leading-none tracking-tight text-ink">{stat.value}</p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{stat.sub}</p>
          </div>
        ))}
      </section>

      <section className="grid divide-y divide-line bg-paper lg:grid-cols-[1.6fr_1fr] lg:divide-x lg:divide-y-0">
        <div className="px-6 py-6 lg:px-10 lg:py-8">
          <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="eyebrow">Shelter ledger</p>
              <h2 className="mt-1 font-display text-2xl tracking-tight text-ink">Occupancy &amp; priority</h2>
            </div>
            <Link
              to="/shelters"
              className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted hover:text-ink"
            >
              All shelters →
            </Link>
          </div>

          <ul className="divide-y divide-line/70">
            {SHELTERS.map((shelter, index) => {
              const pct = Math.round((shelter.population / shelter.capacity) * 100)
              return (
                <li key={shelter.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-4 py-3.5">
                  <span className="font-mono text-[10px] text-muted">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-ink">{shelter.name}</p>
                      <span className={`tag ${priorityTone[shelter.priority]}`}>{shelter.priority}</span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1 flex-1 bg-line/70">
                        <div
                          className={`h-full ${pct >= 90 ? 'bg-crimson' : pct >= 70 ? 'bg-amber' : 'bg-teal'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] tabular-nums text-muted">{pct}%</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-sm font-medium tabular-nums text-ink">
                      {shelter.population.toLocaleString()}
                    </p>
                    <p className="font-mono text-[10px] tabular-nums text-muted">
                      / {shelter.capacity.toLocaleString()}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <div className="flex flex-col px-6 py-6 lg:px-8 lg:py-8">
          <div className="flex items-end justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="eyebrow">Shortfall register</p>
              <h2 className="mt-1 font-display text-2xl tracking-tight text-ink">Unmet demand</h2>
            </div>
            <span className="tag border-crimson/30 bg-crimson-soft text-crimson">
              {UNMET_DEMANDS.length} open
            </span>
          </div>

          <ul className="divide-y divide-line/70">
            {UNMET_DEMANDS.map((item) => (
              <li key={`${item.shelterName}-${item.resourceName}`} className="border-l-2 border-crimson/50 py-3 pl-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{item.resourceName}</p>
                    <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                      {item.shelterName}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-semibold tabular-nums text-crimson">
                    −{item.unmet}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-auto border-t border-line pt-4 font-mono text-[10px] leading-relaxed text-muted">
            Reason codes are generated by the CP-SAT model. Shortfalls never auto-deduct inventory.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-px border-b border-line bg-line lg:grid-cols-4">
        {actions.map((action, index) => (
          <Link
            key={action.to}
            to={action.to}
            className="group flex items-center justify-between gap-3 bg-paper px-5 py-4 transition-colors hover:bg-bone"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="font-mono text-[10px] text-muted">{String(index + 1).padStart(2, '0')}</span>
              <span className="truncate text-sm font-medium text-ink">{action.label}</span>
            </span>
            <span aria-hidden className="text-signal transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
        ))}
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 lg:px-10">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          SUTRA · Decision support for relief logistics
        </p>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
          Last run {new Date(ALLOCATION_RUN.createdAt).toLocaleString('en-GB', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
          })}
        </p>
      </footer>
    </div>
  )
}
