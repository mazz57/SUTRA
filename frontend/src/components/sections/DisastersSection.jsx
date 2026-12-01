import PageHeader from '../PageHeader.jsx'
import { Badge, EmptyState, Panel, PanelHeader, Stat, StatGrid, StatusBadge } from '../Ui.jsx'
import { formatDateTime, formatNumber } from '../../lib/backend.js'

export default function DisastersSection({ scenarios = [], disaster, shelters = [], warehouses = [], editor, onSelect }) {
  const disasterFields = ['name', 'disasterType', 'location', 'description', 'status']
  const active = disaster
  const population = shelters.reduce((sum, shelter) => sum + (shelter.population || 0), 0)

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        code="02 · Incidents"
        title="Disasters"
        description="Scenario register for the operation. Select one to drive every other module."
      />

      <StatGrid columns={3}>
        <Stat label="Scenarios" value={String(scenarios.length).padStart(2, '0')} sub="in the register" />
        <Stat label="Shelters" value={String(shelters.length).padStart(2, '0')} sub={`${formatNumber(population)} people`} tone="teal" />
        <Stat label="Warehouses" value={String(warehouses.length).padStart(2, '0')} sub="supply depots" />
      </StatGrid>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Panel>
          <PanelHeader eyebrow="Register" title="Scenarios" actions={<Badge tone="signal">{scenarios.length}</Badge>} />
          {scenarios.length === 0 ? (
            <EmptyState title="No scenarios yet" description="Create the first disaster scenario to begin planning." />
          ) : (
            <ul className="divide-y divide-line/70">
              {scenarios.map((scenario) => {
                const selected = scenario.id === active?.id
                return (
                  <li key={scenario.id}>
                    <div className={`border-l-2 px-4 py-3.5 transition-colors ${selected ? 'border-signal bg-signal-soft/30' : 'border-transparent hover:bg-bone'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">{scenario.name}</p>
                          <p className="mt-0.5 truncate font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                            {scenario.disasterType} · {scenario.location}
                          </p>
                        </div>
                        <StatusBadge status={scenario.status} />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-3">
                        <span className="font-mono text-[9px] text-muted">{formatDateTime(scenario.createdAt)}</span>
                        <button
                          type="button"
                          disabled={selected}
                          onClick={() => { sessionStorage.setItem('sutraScenario', scenario.id); onSelect?.(scenario.id) }}
                          className={`font-mono text-[9px] uppercase tracking-[0.08em] ${selected ? 'text-teal' : 'text-signal hover:text-ink'}`}
                        >
                          {selected ? '✓ Selected' : 'Use scenario →'}
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <Panel>
          <PanelHeader
            eyebrow="Detail"
            title={active ? active.name : 'No scenario selected'}
            actions={active && <StatusBadge status={active.status} />}
          />
          {!active ? (
            <EmptyState title="Nothing selected" description="Choose a scenario from the register to inspect it." />
          ) : (
            <div className="space-y-5 p-5">
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: 'Type', value: active.disasterType },
                  { label: 'Status', value: active.status },
                  { label: 'Opened', value: formatDateTime(active.createdAt) },
                ].map((item) => (
                  <div key={item.label} className="border border-line bg-bone px-3 py-2.5">
                    <dt className="eyebrow">{item.label}</dt>
                    <dd className="mt-1 truncate text-sm font-medium text-ink">{item.value}</dd>
                  </div>
                ))}
              </dl>

              {active.description && <p className="text-sm leading-relaxed text-graphite">{active.description}</p>}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="border border-line bg-bone px-3 py-3">
                  <p className="eyebrow">Shelters ({shelters.length})</p>
                  <ul className="mt-2 divide-y divide-line/60">
                    {shelters.length === 0 && <li className="py-1 text-xs text-muted">None registered.</li>}
                    {shelters.map((shelter) => (
                      <li key={shelter.id} className="flex items-center justify-between gap-2 py-1.5">
                        <span className="truncate text-xs text-ink">{shelter.name}</span>
                        <span className="shrink-0 font-mono text-[9px] text-muted">{formatNumber(shelter.population)} ppl</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="border border-line bg-bone px-3 py-3">
                  <p className="eyebrow">Warehouses ({warehouses.length})</p>
                  <ul className="mt-2 divide-y divide-line/60">
                    {warehouses.length === 0 && <li className="py-1 text-xs text-muted">None registered.</li>}
                    {warehouses.map((warehouse) => (
                      <li key={warehouse.id} className="flex items-center justify-between gap-2 py-1.5">
                        <span className="truncate text-xs text-ink">{warehouse.name}</span>
                        <Badge tone={warehouse.isActive ? 'teal' : 'neutral'}>{warehouse.isActive ? 'Active' : 'Closed'}</Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {editor('Edit scenario details', disasterFields, '/disasters/' + active.id, active)}
            </div>
          )}
        </Panel>
      </div>

      <Panel>
        <PanelHeader eyebrow="Authoring" title="Create a scenario" description="Register a new disaster file. It becomes selectable immediately." />
        <div className="p-4">
          {editor('New disaster scenario', disasterFields, '/disasters')}
        </div>
      </Panel>
    </div>
  )
}
