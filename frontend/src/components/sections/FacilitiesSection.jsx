import { useState } from 'react'
import PageHeader from '../PageHeader.jsx'
import { Badge, EmptyState, Panel, PanelHeader, PriorityBadge, Progress, Stat, StatGrid } from '../Ui.jsx'
import { formatNumber } from '../../lib/backend.js'

const geo = ['name', 'latitude', 'longitude']

export default function FacilitiesSection({
  section,
  disaster,
  shelters = [],
  warehouses = [],
  resources = [],
  demands = [],
  inventory = [],
  editor,
}) {
  const isShelter = section === 'Shelters'
  const facilities = isShelter ? shelters : warehouses
  const [selectedId, setSelectedId] = useState(null)

  const facility = facilities.find((item) => item.id === selectedId) || facilities[0] || null
  const nameOf = (resourceId) => resources.find((resource) => resource.id === resourceId)?.name || resourceId
  const unitOf = (resourceId) => resources.find((resource) => resource.id === resourceId)?.unit || ''

  const childLines = isShelter ? demands : inventory
  const lines = facility
    ? childLines.filter((line) => (isShelter ? line.shelterId : line.warehouseId) === facility.id)
    : []

  const activeCount = facilities.filter((item) => item.isActive).length
  const population = shelters.reduce((sum, shelter) => sum + (shelter.population || 0), 0)
  const capacity = shelters.reduce((sum, shelter) => sum + (shelter.capacity || 0), 0)
  const totalUnits = inventory.reduce((sum, line) => sum + (line.availableQuantity || 0), 0)
  const verifiedDemands = demands.filter((line) => line.isVerified).length

  const facilityFields = isShelter ? [...geo, 'population', 'capacity', 'priority', 'isActive'] : [...geo, 'isActive']
  const lineFields = isShelter ? ['requiredQuantity', 'currentStock', 'priority', 'isVerified'] : ['availableQuantity']
  const childPath = isShelter ? 'demands' : 'inventory'
  const pluralType = isShelter ? 'shelters' : 'warehouses'
  const singularType = isShelter ? 'shelter' : 'warehouse'

  // Warehouse stock matrix across all depots.
  const warehouseTotals = warehouses.map((warehouse) => ({
    warehouse,
    total: inventory.filter((line) => line.warehouseId === warehouse.id).reduce((sum, line) => sum + (line.availableQuantity || 0), 0),
  }))
  const maxResourceStock = Math.max(1, ...inventory.map((line) => line.availableQuantity || 0))

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        code={isShelter ? '03 · Shelters' : '04 · Supply'}
        title={isShelter ? 'Shelters' : 'Warehouses'}
        description={
          isShelter
            ? 'Shelter capacity, occupancy and verified resource demand.'
            : 'Supply depots and live inventory levels across the scenario.'
        }
      />

      <StatGrid columns={4}>
        <Stat label={isShelter ? 'Shelters' : 'Warehouses'} value={String(facilities.length).padStart(2, '0')} sub={`${activeCount} active`} />
        {isShelter ? (
          <>
            <Stat label="People sheltered" value={formatNumber(population)} sub={`of ${formatNumber(capacity)} capacity`} tone="teal" />
            <Stat label="Verified demand lines" value={String(verifiedDemands)} sub={`${demands.length} total lines`} tone={verifiedDemands ? 'ink' : 'muted'} />
            <Stat label="Occupancy" value={`${capacity ? Math.round((population / capacity) * 100) : 0}%`} sub="of registered capacity" tone={capacity && population / capacity >= 0.9 ? 'crimson' : 'teal'} />
          </>
        ) : (
          <>
            <Stat label="Stock on hand" value={formatNumber(totalUnits)} sub="units available" tone="teal" />
            <Stat label="Resource classes" value={String(resources.length).padStart(2, '0')} sub="catalogued" />
            <Stat label="Inventory lines" value={String(inventory.length)} sub="across all depots" />
          </>
        )}
      </StatGrid>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <Panel>
          <PanelHeader eyebrow="Register" title={isShelter ? 'Shelter list' : 'Depot list'} actions={<Badge tone="signal">{facilities.length}</Badge>} />
          {facilities.length === 0 ? (
            <EmptyState title={`No ${pluralType} yet`} description={`Register a ${singularType} to begin planning.`} />
          ) : (
            <ul className="divide-y divide-line/70">
              {facilities.map((item) => {
                const selected = item.id === facility?.id
                const pct = isShelter && item.capacity ? Math.round((item.population / item.capacity) * 100) : null
                const units = isShelter ? null : inventory.filter((line) => line.warehouseId === item.id).reduce((sum, line) => sum + (line.availableQuantity || 0), 0)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`block w-full border-l-2 px-4 py-3.5 text-left transition-colors ${selected ? 'border-signal bg-signal-soft/30' : 'border-transparent hover:bg-bone'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 truncate text-sm font-medium text-ink">{item.name}</p>
                        {isShelter ? <PriorityBadge priority={item.priority} /> : <Badge tone={item.isActive ? 'teal' : 'neutral'}>{item.isActive ? 'Active' : 'Closed'}</Badge>}
                      </div>
                      {isShelter ? (
                        <>
                          <div className="mt-2 flex items-center gap-3">
                            <Progress value={pct} tone={pct >= 90 ? 'crimson' : pct >= 70 ? 'amber' : 'teal'} className="flex-1" />
                            <span className="font-mono text-[9px] tabular-nums text-muted">{formatNumber(item.population)} / {formatNumber(item.capacity)}</span>
                          </div>
                        </>
                      ) : (
                        <p className="mt-1 font-mono text-[10px] tabular-nums text-muted">{formatNumber(units)} units · {Number(item.latitude).toFixed(3)}, {Number(item.longitude).toFixed(3)}</p>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel>
            <PanelHeader
              eyebrow="Detail"
              title={facility ? facility.name : 'No facility selected'}
              actions={facility && (isShelter ? <PriorityBadge priority={facility.priority} /> : <Badge tone={facility.isActive ? 'teal' : 'neutral'}>{facility.isActive ? 'Active' : 'Closed'}</Badge>)}
            />
            {!facility ? (
              <EmptyState title="Nothing selected" description="Select a facility from the list to inspect it." />
            ) : (
              <div className="space-y-5 p-5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                  <span>{Number(facility.latitude).toFixed(4)}, {Number(facility.longitude).toFixed(4)}</span>
                  <span className="text-line">/</span>
                  <span>{isShelter ? 'Demand profile' : 'Inventory profile'}</span>
                </div>

                {isShelter && (
                  <div className="grid grid-cols-3 gap-3">
                    <div className="border border-line bg-bone px-3 py-2.5 text-center">
                      <p className="font-display text-2xl leading-none text-teal">{formatNumber(facility.population)}</p>
                      <p className="eyebrow mt-1">People</p>
                    </div>
                    <div className="border border-line bg-bone px-3 py-2.5 text-center">
                      <p className="font-display text-2xl leading-none text-ink">{formatNumber(facility.capacity)}</p>
                      <p className="eyebrow mt-1">Capacity</p>
                    </div>
                    <div className="border border-line bg-bone px-3 py-2.5 text-center">
                      <p className="font-display text-2xl leading-none text-amber">{facility.capacity ? Math.round((facility.population / facility.capacity) * 100) : 0}%</p>
                      <p className="eyebrow mt-1">Occupancy</p>
                    </div>
                  </div>
                )}

                {!isShelter && (() => {
                  const units = inventory.filter((line) => line.warehouseId === facility.id).reduce((sum, line) => sum + (line.availableQuantity || 0), 0)
                  return (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="border border-line bg-bone px-3 py-2.5 text-center">
                        <p className="font-display text-2xl leading-none text-teal">{formatNumber(units)}</p>
                        <p className="eyebrow mt-1">Units on hand</p>
                      </div>
                      <div className="border border-line bg-bone px-3 py-2.5 text-center">
                        <p className="font-display text-2xl leading-none text-ink">{String(lines.length).padStart(2, '0')}</p>
                        <p className="eyebrow mt-1">Resource lines</p>
                      </div>
                    </div>
                  )
                })()}

                {lines.length === 0 ? (
                  <EmptyState title={`No ${isShelter ? 'demand' : 'stock'} records`} description={`Add a ${isShelter ? 'demand line' : 'stock line'} using the controls below.`} />
                ) : (
                  <div className="overflow-x-auto border border-line">
                    <table className="table-base">
                      <thead>
                        <tr>
                          <th>Resource</th>
                          {isShelter ? (
                            <>
                              <th className="text-right">Required</th>
                              <th className="text-right">On hand</th>
                              <th>Priority</th>
                              <th>Verified</th>
                            </>
                          ) : (
                            <>
                              <th className="text-right">Available</th>
                              <th>Share</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {lines.map((line) => (
                          <tr key={line.id}>
                            <td className="font-medium text-ink">{nameOf(line.resourceId)}</td>
                            {isShelter ? (
                              <>
                                <td className="text-right tabular-nums text-graphite">{formatNumber(line.requiredQuantity)} <span className="text-muted">{unitOf(line.resourceId)}</span></td>
                                <td className="text-right tabular-nums text-graphite">{formatNumber(line.currentStock)}</td>
                                <td><PriorityBadge priority={line.priority} /></td>
                                <td><Badge tone={line.isVerified ? 'teal' : 'neutral'}>{line.isVerified ? 'Verified' : 'Unverified'}</Badge></td>
                              </>
                            ) : (
                              <>
                                <td className="text-right font-semibold tabular-nums text-teal">{formatNumber(line.availableQuantity)} <span className="font-normal text-muted">{unitOf(line.resourceId)}</span></td>
                                <td>
                                  <div className="flex items-center gap-2">
                                    <Progress value={Math.round(((line.availableQuantity || 0) / maxResourceStock) * 100)} className="w-24" />
                                    <span className="font-mono text-[9px] tabular-nums text-muted">{Math.round(((line.availableQuantity || 0) / maxResourceStock) * 100)}%</span>
                                  </div>
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  <div className="min-w-0 flex-1">{editor(`Edit ${singularType} details`, facilityFields, '/' + pluralType + '/' + facility.id, facility, undefined, true)}</div>
                  <div className="min-w-0 flex-1">{editor(`Add ${isShelter ? 'demand' : 'stock'} line`, ['resourceId', ...lineFields], '/' + pluralType + '/' + facility.id + '/' + childPath, null, resources, true)}</div>
                </div>

                {lines.length > 0 && (
                  <details className="border border-line bg-bone">
                    <summary className="cursor-pointer list-none px-3 py-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted [&::-webkit-details-marker]:hidden">
                      Adjust {isShelter ? 'demand' : 'stock'} lines ({lines.length})
                    </summary>
                    <div className="grid grid-cols-1 gap-2 border-t border-line p-3 sm:grid-cols-2">
                      {lines.map((line) => (
                        <div key={line.id}>
                          {editor(`${nameOf(line.resourceId)} · ${formatNumber(line.requiredQuantity ?? line.availableQuantity)}`, lineFields, '/' + childPath + '/' + line.id, line, undefined, true)}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </Panel>

          {!isShelter && (
            <Panel>
              <PanelHeader eyebrow="Comparison" title="Inventory across depots" description="Stock of each resource by warehouse." />
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Resource</th>
                      {warehouseTotals.map(({ warehouse }) => <th key={warehouse.id} className="text-right">{warehouse.name}</th>)}
                      <th className="text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resources.map((resource) => {
                      const cols = warehouseTotals.map(({ warehouse }) => (
                        inventory.find((line) => line.warehouseId === warehouse.id && line.resourceId === resource.id)?.availableQuantity ?? 0
                      ))
                      const total = cols.reduce((sum, value) => sum + value, 0)
                      return (
                        <tr key={resource.id}>
                          <td className="font-medium text-ink">{resource.name}</td>
                          {cols.map((value, index) => <td key={index} className="text-right tabular-nums text-graphite">{formatNumber(value)}</td>)}
                          <td className="text-right font-semibold tabular-nums text-ink">{formatNumber(total)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      </div>

      <Panel>
        <PanelHeader eyebrow="Authoring" title={`Register ${singularType} & resource catalog`} description={`Create ${pluralType} or extend the shared resource catalog.`} />
        <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-2">
          {editor(`Register ${singularType}`, facilityFields, basePathFor(disaster, pluralType), null, undefined, false)}
          {editor('Create resource', ['name', 'unit'], '/resources', null, undefined, false)}
        </div>
      </Panel>
    </div>
  )
}

function basePathFor(disaster, pluralType) {
  return disaster ? `/disasters/${disaster.id}/${pluralType}` : '/disasters/placeholder'
}
