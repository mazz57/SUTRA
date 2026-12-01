import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import {
  Badge,
  EmptyState,
  ErrorNote,
  InfoNote,
  LoadingState,
  Panel,
  PanelHeader,
  Progress,
  Stat,
  StatGrid,
  StatusBadge,
  Tabs,
} from '../components/Ui.jsx'
import { apiList, apiPost } from '../lib/api.js'
import {
  ALGORITHM_LABELS,
  ALGORITHM_OPTIONS,
  buildNameMaps,
  formatDateTime,
  formatNumber,
  getDemoDisaster,
} from '../lib/backend.js'

export default function Allocation() {
  const [disaster, setDisaster] = useState(null)
  const [resources, setResources] = useState([])
  const [runs, setRuns] = useState([])
  const [selectedRunId, setSelectedRunId] = useState(null)
  const [livePlan, setLivePlan] = useState(null)
  const [algorithm, setAlgorithm] = useState('CP_SAT')
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('lines')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const demo = await getDemoDisaster()
      if (!demo) {
        throw new Error('No disaster found. Run "npm run db:seed:demo" in backend/.')
      }
      const [runResult, resourceResult] = await Promise.all([
        apiList(`/disasters/${demo.id}/allocation-runs`),
        apiList('/resources'),
      ])
      setDisaster(demo)
      setResources(resourceResult)
      setRuns(runResult)
      setLivePlan(null)
      setSelectedRunId(runResult.length ? runResult[0].id : null)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    load()
  }, [load])

  const selectedRun = runs.find((run) => run.id === selectedRunId) || null
  const plan = livePlan || selectedRun?.resultJson || null
  const names = buildNameMaps(plan, resources)

  async function handleRun() {
    if (!disaster) return
    setRunning(true)
    setError(null)
    try {
      const result = await apiPost(`/disasters/${disaster.id}/allocation-runs`, { algorithm })
      const { run, plan: newPlan } = result.data
      setRuns((previous) => [run, ...previous.filter((item) => item.id !== run.id)])
      setSelectedRunId(run.id)
      setLivePlan(newPlan)
      setTab('lines')
    } catch (err) {
      setError(err)
    } finally {
      setRunning(false)
    }
  }

  async function approveRun() {
    setRunning(true)
    setError(null)
    try {
      const { data } = await apiPost('/allocation-runs/' + selectedRun.id + '/approve')
      setRuns(previous => previous.map(run => run.id === data.id ? data : run))
    } catch (err) { setError(err) }
    finally { setRunning(false) }
  }

  if (loading) {
    return <div className="p-6"><Panel><LoadingState label="Loading allocation runs from the backend…" /></Panel></div>
  }

  if (!disaster) {
    return (
      <div className="space-y-3 p-6">
        <ErrorNote>{error ? error.message : 'No disaster available.'}</ErrorNote>
        <button type="button" onClick={load} className="btn btn-solid">Retry</button>
      </div>
    )
  }

  const summary = plan?.summary
  const totalRequired = summary?.totalRequiredQuantity ?? 0
  const totalAllocated = summary?.totalAllocatedQuantity ?? 0
  const totalUnmet = summary?.totalUnmetQuantity ?? 0
  const fulfilment = selectedRun?.objectiveValue ?? 0

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        code="05 · Optimiser"
        title="Allocation"
        description={`${disaster.name} · live runs persisted in PostgreSQL`}
        actions={
          <>
            <label className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-muted">
              Algorithm
              <select
                value={algorithm}
                onChange={(event) => setAlgorithm(event.target.value)}
                className="field-control w-auto py-1.5 text-[11px]"
              >
                {ALGORITHM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={handleRun} disabled={running} className="btn btn-solid">
              {running ? 'Running…' : 'Run allocation'}
            </button>
          </>
        }
      />

      {error && <ErrorNote>{error.message}</ErrorNote>}

      {!selectedRun && (
        <InfoNote>No allocation runs yet. Choose an algorithm and click <b>Run allocation</b>.</InfoNote>
      )}

      {selectedRun && !plan && (
        <InfoNote>Run v{selectedRun.version} · {selectedRun.status}. This historical run has no detailed snapshot.</InfoNote>
      )}

      {plan && (
        <>
          <Panel>
            <PanelHeader
              eyebrow={`Run v${selectedRun?.version} · ${selectedRun?.id?.slice(0, 8)}`}
              title={ALGORITHM_LABELS[selectedRun?.algorithm] || selectedRun?.algorithm}
              actions={
                <>
                  <StatusBadge status={selectedRun?.status} />
                  {selectedRun?.approvedAt ? (
                    <Badge tone="teal">Approved {formatDateTime(selectedRun.approvedAt)}</Badge>
                  ) : (
                    <button
                      type="button"
                      className="btn"
                      disabled={running || !['FEASIBLE', 'OPTIMAL'].includes(selectedRun?.status)}
                      onClick={approveRun}
                    >
                      Approve plan
                    </button>
                  )}
                </>
              }
            />
            <div className="grid grid-cols-1 gap-px border-b border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              <div className="bg-paper px-4 py-3">
                <p className="eyebrow">Fulfilment</p>
                <p className="mt-1 font-display text-2xl leading-none text-teal">{fulfilment}%</p>
              </div>
              <div className="bg-paper px-4 py-3">
                <p className="eyebrow">Execution</p>
                <p className="mt-1 font-mono text-sm text-ink">{selectedRun?.executionTimeMs != null ? `${selectedRun.executionTimeMs} ms` : 'n/a'}</p>
              </div>
              <div className="bg-paper px-4 py-3">
                <p className="eyebrow">Created</p>
                <p className="mt-1 text-xs text-graphite">{formatDateTime(selectedRun?.createdAt)}</p>
              </div>
              <div className="bg-paper px-4 py-3">
                <p className="eyebrow">Graph</p>
                <p className="mt-1 font-mono text-[11px] text-graphite">{plan.graph?.nodeCount} nodes · {plan.graph?.usableEdgeCount} usable</p>
              </div>
            </div>
            {plan.processingOrder && (
              <p className="border-b border-line px-5 py-3 text-[11px] leading-relaxed text-muted">{plan.processingOrder}</p>
            )}
            <div className="px-5 py-4">
              <div className="flex items-center justify-between">
                <p className="eyebrow">Verified demand fulfilment</p>
                <p className="font-mono text-xs font-semibold text-teal">{fulfilment}%</p>
              </div>
              <Progress value={fulfilment} className="mt-2 h-2" />
              <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.08em] text-muted">
                {plan.graph?.excludedEdgeCount} inaccessible edges excluded from routing
              </p>
            </div>
          </Panel>

          <StatGrid columns={4}>
            <Stat label="Units demanded" value={formatNumber(totalRequired)} />
            <Stat label="Units allocated" value={formatNumber(totalAllocated)} tone="teal" />
            <Stat label="Units skipped" value={formatNumber(summary?.totalSkippedQuantity)} tone="muted" />
            <Stat label="Units unmet" value={formatNumber(totalUnmet)} tone="crimson" />
          </StatGrid>

          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'lines', label: `Allocation lines (${plan.allocations?.length || 0})` },
              { id: 'unmet', label: `Unmet demand (${plan.unmet?.length || 0})` },
              { id: 'skipped', label: `Skipped (${plan.skipped?.length || 0})` },
              { id: 'history', label: `Run history (${runs.length})` },
            ]}
          />

          {tab === 'lines' && (
            <Panel>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Warehouse</th>
                      <th>Shelter</th>
                      <th>Resource</th>
                      <th className="text-right">Qty</th>
                      <th className="text-right">Distance</th>
                      <th className="text-right">Travel</th>
                      <th>Route</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(plan.allocations || []).map((line, index) => (
                      <tr key={`${line.warehouseId}-${line.shelterId}-${line.resourceId}-${index}`}>
                        <td className="font-medium text-ink">{names.warehouses[line.warehouseId] || line.warehouseId}</td>
                        <td className="text-graphite">{names.shelters[line.shelterId] || line.shelterId}</td>
                        <td className="text-graphite">{names.resourceNames[line.resourceId] || line.resourceId}</td>
                        <td className="text-right font-semibold tabular-nums text-teal">{formatNumber(line.allocatedQuantity)}</td>
                        <td className="text-right tabular-nums text-muted">{line.routeDistanceKm} km</td>
                        <td className="text-right tabular-nums text-muted">{line.routeTravelTimeMin} min</td>
                        <td className="text-[11px] text-muted">{(line.routeNodePath || []).map((node) => plan.roadNodeNames?.[node] || node).join(' → ')}</td>
                      </tr>
                    ))}
                    {(plan.allocations || []).length === 0 && (
                      <tr><td colSpan={7}><EmptyState title="No allocations" description="This plan allocated no resources." /></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {tab === 'unmet' && (
            <Panel>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Shelter</th>
                      <th>Resource</th>
                      <th className="text-right">Required</th>
                      <th className="text-right">Allocated</th>
                      <th className="text-right">Unmet</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(plan.unmet || []).map((line, index) => (
                      <tr key={`${line.shelterId}-${line.resourceId}-${index}`}>
                        <td className="font-medium text-ink">{names.shelters[line.shelterId] || line.shelterId}</td>
                        <td className="text-graphite">{names.resourceNames[line.resourceId] || line.resourceId}</td>
                        <td className="text-right tabular-nums text-graphite">{formatNumber(line.requiredQuantity)}</td>
                        <td className="text-right tabular-nums text-graphite">{formatNumber(line.fulfilledQuantity)}</td>
                        <td className="text-right font-bold tabular-nums text-crimson">−{formatNumber(line.unmetQuantity)}</td>
                        <td className="font-mono text-[10px] text-muted">{line.reason}</td>
                      </tr>
                    ))}
                    {(plan.unmet || []).length === 0 && (
                      <tr><td colSpan={6}><EmptyState title="All verified demand fulfilled" /></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          {tab === 'skipped' && (
            <Panel>
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Shelter</th>
                      <th>Resource</th>
                      <th className="text-right">Required</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(plan.skipped || []).map((line, index) => (
                      <tr key={`${line.shelterId}-${line.resourceId}-${index}`}>
                        <td className="font-medium text-ink">{names.shelters[line.shelterId] || line.shelterId}</td>
                        <td className="text-graphite">{names.resourceNames[line.resourceId] || line.resourceId}</td>
                        <td className="text-right tabular-nums text-graphite">{formatNumber(line.requiredQuantity)}</td>
                        <td className="font-mono text-[10px] text-muted">{line.reason}</td>
                      </tr>
                    ))}
                    {(plan.skipped || []).length === 0 && (
                      <tr><td colSpan={4}><EmptyState title="No unverified demand" description="Every demand line in this scenario is verified." /></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}

      {runs.length > 0 && (tab === 'history' || !plan) && (
        <Panel>
          <PanelHeader eyebrow="Ledger" title="Run history" actions={<Badge tone="signal">{runs.length}</Badge>} />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Algorithm</th>
                  <th>Status</th>
                  <th className="text-right">Allocated</th>
                  <th className="text-right">Unmet</th>
                  <th className="text-right">Fulfilment</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    onClick={() => { setSelectedRunId(run.id); setLivePlan(null); setTab('lines') }}
                    className={`cursor-pointer ${run.id === selectedRunId ? 'bg-bone' : ''}`}
                  >
                    <td className="font-mono font-medium text-ink">v{run.version}</td>
                    <td className="text-graphite">{ALGORITHM_LABELS[run.algorithm] || run.algorithm}</td>
                    <td><StatusBadge status={run.status} /></td>
                    <td className="text-right tabular-nums text-teal">{run.resultJson?.summary ? formatNumber(run.resultJson.summary.totalAllocatedQuantity) : '—'}</td>
                    <td className="text-right tabular-nums text-crimson">{run.resultJson?.summary ? formatNumber(run.resultJson.summary.totalUnmetQuantity) : '—'}</td>
                    <td className="text-right font-semibold tabular-nums text-ink">{run.objectiveValue == null ? '—' : run.objectiveValue + '%'}</td>
                    <td className="text-[11px] text-muted">{formatDateTime(run.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}
    </div>
  )
}
