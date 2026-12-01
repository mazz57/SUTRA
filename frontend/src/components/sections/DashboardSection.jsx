import { Link } from 'react-router-dom'
import PageHeader from '../PageHeader.jsx'
import { Badge, EmptyState, Panel, PanelHeader, Progress, PriorityBadge, Stat, StatGrid, StatusBadge } from '../Ui.jsx'
import { ALGORITHM_LABELS, buildNameMaps, formatDateTime, formatNumber } from '../../lib/backend.js'

export default function DashboardSection({ disaster, shelters = [], warehouses = [], resources = [], runs = [], network, inventory = [] }) {
  const latestRun = runs[0] || null
  const plan = latestRun?.resultJson || null
  const summary = plan?.summary
  const names = buildNameMaps(plan, resources)

  const population = shelters.reduce((sum, shelter) => sum + (shelter.population || 0), 0)
  const capacity = shelters.reduce((sum, shelter) => sum + (shelter.capacity || 0), 0)
  const activeShelters = shelters.filter((shelter) => shelter.isActive).length
  const activeWarehouses = warehouses.filter((warehouse) => warehouse.isActive).length
  const stockUnits = inventory.length
    ? inventory.reduce((sum, item) => sum + (item.availableQuantity || 0), 0)
    : (plan?.remainingInventory || []).reduce((sum, item) => sum + (item.availableQuantity || 0), 0)
  const fulfilment = latestRun?.objectiveValue ?? 0
  const unmet = plan?.unmet || []
  const nodeCount = network?.nodes?.length ?? 0

  const shortfallRows = unmet.map((line) => ({
    key: `${line.shelterId}-${line.resourceId}`,
    shelter: names.shelters[line.shelterId] || line.shelterId,
    resource: names.resourceNames[line.resourceId] || line.resourceId,
    quantity: line.unmetQuantity,
    reason: line.reason,
  }))

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        code="01 · Overview"
        title="Dashboard"
        description="Live operating picture for the selected relief scenario."
        actions={<Link to="/allocation" className="btn btn-solid">Open allocation →</Link>}
      />

      <Panel>
        <div className="grid grid-cols-1 divide-y divide-line lg:grid-cols-[1.6fr_1fr] lg:divide-x lg:divide-y-0">
          <div className="px-5 py-6 lg:px-8 lg:py-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="crimson">Active incident</Badge>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
                {disaster.disasterType} · {disaster.status}
              </span>
            </div>
            <h2 className="mt-5 max-w-xl font-display text-3xl leading-[1.02] tracking-tight text-ink sm:text-4xl">
              {disaster.name}
            </h2>
            {disaster.description && (
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-graphite">{disaster.description}</p>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span className="text-graphite">{disaster.location}</span>
              <span className="text-line">/</span>
              <span>{formatDateTime(disaster.createdAt)}</span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-6 px-5 py-6 lg:px-8 lg:py-8">
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow">Priority-weighted fulfilment</p>
              {latestRun && <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">v{latestRun.version}</span>}
            </div>

            {latestRun ? (
              <div>
                <div className="flex items-end gap-1">
                  <span className="font-display text-6xl leading-none tracking-tight text-ink lg:text-7xl">{fulfilment}</span>
                  <span className="mb-1.5 font-display text-2xl leading-none text-muted">%</span>
                </div>
                <Progress value={fulfilment} className="mt-4 h-1.5" />
                <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3">
                  <div>
                    <dt className="eyebrow">Demanded</dt>
                    <dd className="mt-1 font-mono text-sm tabular-nums text-ink">{formatNumber(summary?.totalRequiredQuantity)}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow">Unmet</dt>
                    <dd className="mt-1 font-mono text-sm tabular-nums text-crimson">{formatNumber(summary?.totalUnmetQuantity)}</dd>
                  </div>
                  <div>
                    <dt className="eyebrow">Algorithm</dt>
                    <dd className="mt-1 truncate font-mono text-[11px] text-graphite">{ALGORITHM_LABELS[latestRun.algorithm] || latestRun.algorithm}</dd>
                  </div>
                </dl>
              </div>
            ) : (
              <EmptyState
                title="No saved plan yet"
                description="Generate an allocation run to populate the fulfilment picture."
                action={<Link to="/allocation" className="btn btn-solid">Run allocation</Link>}
              />
            )}

            {latestRun && (
              <div className="flex items-center justify-between border-t border-line pt-3">
                <StatusBadge status={latestRun.status} />
                <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
                  {latestRun.executionTimeMs != null ? `${latestRun.executionTimeMs} ms` : 'n/a'}
                </span>
              </div>
            )}
          </div>
        </div>
      </Panel>

      <StatGrid columns={4}>
        <Stat label="Shelters" value={String(shelters.length).padStart(2, '0')} sub={`${activeShelters} active`} />
        <Stat label="Warehouses" value={String(warehouses.length).padStart(2, '0')} sub={`${activeWarehouses} active`} />
        <Stat label="Road nodes" value={String(nodeCount).padStart(2, '0')} sub={network ? `${network.edgeCount ?? network.edges?.length ?? 0} edges` : 'not loaded'} />
        <Stat label="People sheltered" value={formatNumber(population)} sub={`of ${formatNumber(capacity)} capacity`} tone="teal" />
      </StatGrid>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Panel>
          <PanelHeader
            eyebrow="Shelter ledger"
            title="Occupancy & priority"
            actions={<Link to="/shelters" className="font-mono text-[9px] uppercase tracking-[0.1em] text-muted hover:text-ink">All shelters →</Link>}
          />
          {shelters.length === 0 ? (
            <EmptyState title="No shelters registered" description="Register a shelter to see occupancy here." />
          ) : (
            <ul className="divide-y divide-line/70">
              {shelters.map((shelter, index) => {
                const pct = shelter.capacity ? Math.round((shelter.population / shelter.capacity) * 100) : 0
                const tone = pct >= 90 ? 'crimson' : pct >= 70 ? 'amber' : 'teal'
                return (
                  <li key={shelter.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-4 px-5 py-3.5">
                    <span className="font-mono text-[10px] text-muted">{String(index + 1).padStart(2, '0')}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink">{shelter.name}</p>
                        <PriorityBadge priority={shelter.priority} />
                        {!shelter.isActive && <Badge tone="neutral">Inactive</Badge>}
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <Progress value={pct} tone={tone} className="flex-1" />
                        <span className="font-mono text-[10px] tabular-nums text-muted">{pct}%</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm tabular-nums text-ink">{formatNumber(shelter.population)}</p>
                      <p className="font-mono text-[10px] tabular-nums text-muted">/ {formatNumber(shelter.capacity)}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            eyebrow="Shortfall register"
            title="Unmet demand"
            actions={<Badge tone={shortfallRows.length ? 'crimson' : 'teal'}>{shortfallRows.length} open</Badge>}
          />
          {shortfallRows.length === 0 ? (
            <EmptyState
              title={latestRun ? 'All verified demand fulfilled' : 'No plan to review'}
              description={latestRun ? 'There are no open shortfalls in the latest plan.' : 'Run an allocation to rank shortfalls.'}
            />
          ) : (
            <ul className="divide-y divide-line/70">
              {shortfallRows.map((row) => (
                <li key={row.key} className="border-l-2 border-crimson/50 px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{row.resource}</p>
                      <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.08em] text-muted">{row.shelter}</p>
                      <p className="mt-1 font-mono text-[9px] text-muted">{row.reason}</p>
                    </div>
                    <p className="shrink-0 font-mono text-sm font-semibold tabular-nums text-crimson">−{formatNumber(row.quantity)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel>
        <PanelHeader eyebrow="Supply" title="Live stock position" description="Available inventory reported across active warehouses." />
        <StatGrid columns={3} className="border-0">
          <Stat label="Stock on hand" value={formatNumber(stockUnits)} sub="units across active facilities" tone="teal" />
          <Stat label="Resource classes" value={String(resources.length).padStart(2, '0')} sub="catalogued" />
          <Stat label="Latest run" value={latestRun ? `v${latestRun.version}` : '—'} sub={latestRun ? formatDateTime(latestRun.createdAt) : 'no runs yet'} tone="muted" />
        </StatGrid>
      </Panel>
    </div>
  )
}
