import { useCallback, useEffect, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { apiList, apiPost } from '../lib/api.js'
import {
  ALGORITHM_LABELS,
  ALGORITHM_OPTIONS,
  buildNameMaps,
  formatDateTime,
  formatNumber,
  getDemoDisaster,
} from '../lib/backend.js'

const statusColor = {
  OPTIMAL:    'bg-teal-soft text-teal',
  FEASIBLE:   'bg-teal-soft text-teal',
  INFEASIBLE: 'bg-crimson-soft text-crimson',
  UNKNOWN:    'bg-line/60 text-muted',
}

function Banner({ tone = 'error', children }) {
  const tones = {
    error: 'border-crimson/25 bg-crimson-soft text-crimson',
    info:  'border-line bg-bone text-teal',
  }
  return (
    <div className={`rounded-none border p-4 text-xs ${tones[tone]}`}>{children}</div>
  )
}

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
      const loadedRuns = runResult
      setDisaster(demo)
      setResources(resourceResult)
      setRuns(loadedRuns)
      setLivePlan(null)
      setSelectedRunId(loadedRuns.length ? loadedRuns[0].id : null)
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
      const result = await apiPost(`/disasters/${disaster.id}/allocation-runs`, {
        algorithm,
      })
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
    return (
      <div className="p-6">
        <Banner tone="info">Loading allocation runs from the backend…</Banner>
      </div>
    )
  }

  if (!disaster) {
    return (
      <div className="p-6 space-y-3">
        <Banner>{error ? error.message : 'No disaster available.'}</Banner>
        <button onClick={load} className="rounded-sm bg-ink px-4 py-2 text-xs font-semibold text-white">
          Retry
        </button>
      </div>
    )
  }

  const summary = plan?.summary
  const totalRequired = summary?.totalRequiredQuantity ?? 0
  const totalAllocated = summary?.totalAllocatedQuantity ?? 0
  const totalUnmet = summary?.totalUnmetQuantity ?? 0
  const fulfilment = selectedRun?.objectiveValue ?? 0

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        code="05 · Optimiser"
        title="Allocation"
        description={`${disaster.name} · live runs persisted in PostgreSQL`}
        actions={
          <>
            <label className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              Algorithm
              <select
                value={algorithm}
                onChange={(event) => setAlgorithm(event.target.value)}
                className="border border-line bg-paper px-2 py-2 font-mono text-[11px] text-ink"
              >
                {ALGORITHM_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <button
              onClick={handleRun}
              disabled={running}
              className="btn btn-solid"
            >
              {running ? 'Running…' : 'Run allocation'}
            </button>
          </>
        }
      />

      {error && <Banner>{error.message}</Banner>}

      {!selectedRun && (
        <Banner tone="info">
          No allocation runs yet. Choose an algorithm and click <b>Run allocation</b>.
        </Banner>
      )}

      {selectedRun && !plan && <Banner tone="info">Run v{selectedRun.version} · {selectedRun.status}. This historical run has no detailed snapshot.</Banner>}

      {plan && (
        <>
          <div className="rounded-none border border-line bg-paper p-5">
            <div className="flex flex-wrap items-center gap-6 justify-between">
              <div>
                <p className="text-xs text-muted">Run</p>
                <p className="text-sm font-mono font-medium text-ink">
                  v{selectedRun?.version} · {selectedRun?.id?.slice(0, 8)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Algorithm</p>
                <p className="text-sm font-semibold text-ink">
                  {ALGORITHM_LABELS[selectedRun?.algorithm] || selectedRun?.algorithm}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Solver status</p>
                <span className={`px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${statusColor[selectedRun?.status] || statusColor.UNKNOWN}`}>
                  {selectedRun?.status || 'UNKNOWN'}
                </span>
              </div>
              <div>
                <p className="text-xs text-muted">Fulfilment</p>
                <p className="text-sm font-bold text-teal">{fulfilment}%</p>
              </div>
              <div>
                <p className="text-xs text-muted">Execution</p>
                <p className="text-sm font-semibold text-ink">
                  {selectedRun?.executionTimeMs != null ? `${selectedRun.executionTimeMs} ms` : 'n/a'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Created</p>
                <p className="text-sm text-graphite">{formatDateTime(selectedRun?.createdAt)}</p>
              </div>
            </div>
            <div className="mt-4">
              {selectedRun?.approvedAt ? <p>Approved {formatDateTime(selectedRun.approvedAt)}</p> :
                <button className="border px-3 py-2" disabled={running || !['FEASIBLE','OPTIMAL'].includes(selectedRun?.status)} onClick={approveRun}>Approve plan</button>}
            </div>
            {plan.processingOrder && (
              <p className="mt-4 border-t border-line/60 pt-3 text-[11px] leading-relaxed text-muted">
                {plan.processingOrder}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Units demanded', value: formatNumber(totalRequired), color: 'text-ink' },
              { label: 'Units allocated', value: formatNumber(totalAllocated), color: 'text-teal' },
              { label: 'Units skipped', value: formatNumber(summary?.totalSkippedQuantity), color: 'text-muted' },
              { label: 'Units unmet',     value: formatNumber(totalUnmet),     color: 'text-crimson'   },
            ].map((card) => (
              <div key={card.label} className="rounded-none border border-line bg-paper p-4 text-center">
                <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
                <p className="text-xs text-muted mt-1">{card.label}</p>
              </div>
            ))}
          </div>

          <div className="rounded-none border border-line bg-paper p-5">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-graphite">Verified demand fulfilment</p>
              <p className="text-xs font-bold text-teal">{fulfilment}%</p>
            </div>
            <div className="w-full bg-line/60 rounded-full h-3">
              <div className="bg-teal h-3 rounded-full" style={{ width: `${fulfilment}%` }} />
            </div>
            <p className="mt-2 text-[11px] text-muted">
              Graph: {plan.graph?.nodeCount} nodes · {plan.graph?.usableEdgeCount} usable edges ·{' '}
              {plan.graph?.excludedEdgeCount} inaccessible
            </p>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-line">
            {[
              { id: 'lines',   label: `Allocation lines (${plan.allocations?.length || 0})` },
              { id: 'unmet',   label: `Unmet demand (${plan.unmet?.length || 0})` },
              { id: 'skipped', label: `Skipped (${plan.skipped?.length || 0})` },
              { id: 'history', label: `Run history (${runs.length})` },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
                  tab === item.id
                    ? 'border-signal text-teal'
                    : 'border-transparent text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'lines' && (
            <div className="rounded-none border border-line bg-paper overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-bone">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-muted">Warehouse</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Shelter</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Resource</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Qty</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Distance</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Travel</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Route</th>
                  </tr>
                </thead>
                <tbody>
                  {(plan.allocations || []).map((line, index) => (
                    <tr key={`${line.warehouseId}-${line.shelterId}-${line.resourceId}-${index}`} className="border-t border-line/60 hover:bg-bone">
                      <td className="px-4 py-2 font-medium text-ink">{names.warehouses[line.warehouseId] || line.warehouseId}</td>
                      <td className="px-4 py-2 text-graphite">{names.shelters[line.shelterId] || line.shelterId}</td>
                      <td className="px-4 py-2 text-graphite">{names.resourceNames[line.resourceId] || line.resourceId}</td>
                      <td className="px-4 py-2 text-right font-semibold text-teal">{formatNumber(line.allocatedQuantity)}</td>
                      <td className="px-4 py-2 text-right text-muted">{line.routeDistanceKm} km</td>
                      <td className="px-4 py-2 text-right text-muted">{line.routeTravelTimeMin} min</td>
                      <td className="px-4 py-2 text-muted">
                        {(line.routeNodePath || []).map((node) => plan.roadNodeNames?.[node] || node).join(' → ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'unmet' && (
            <div className="rounded-none border border-line bg-paper overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-bone">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-muted">Shelter</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Resource</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Required</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Allocated</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Unmet</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {(plan.unmet || []).map((line, index) => (
                    <tr key={`${line.shelterId}-${line.resourceId}-${index}`} className="border-t border-line/60 hover:bg-crimson-soft">
                      <td className="px-4 py-2 font-medium text-ink">{names.shelters[line.shelterId] || line.shelterId}</td>
                      <td className="px-4 py-2 text-graphite">{names.resourceNames[line.resourceId] || line.resourceId}</td>
                      <td className="px-4 py-2 text-right text-graphite">{formatNumber(line.requiredQuantity)}</td>
                      <td className="px-4 py-2 text-right text-graphite">{formatNumber(line.fulfilledQuantity)}</td>
                      <td className="px-4 py-2 text-right font-bold text-crimson">−{formatNumber(line.unmetQuantity)}</td>
                      <td className="px-4 py-2 font-mono text-[10px] text-muted">{line.reason}</td>
                    </tr>
                  ))}
                  {(plan.unmet || []).length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">All verified demand was fulfilled.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'skipped' && (
            <div className="rounded-none border border-line bg-paper overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-bone">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-muted">Shelter</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Resource</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Required</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {(plan.skipped || []).map((line, index) => (
                    <tr key={`${line.shelterId}-${line.resourceId}-${index}`} className="border-t border-line/60">
                      <td className="px-4 py-2 font-medium text-ink">{names.shelters[line.shelterId] || line.shelterId}</td>
                      <td className="px-4 py-2 text-graphite">{names.resourceNames[line.resourceId] || line.resourceId}</td>
                      <td className="px-4 py-2 text-right text-graphite">{formatNumber(line.requiredQuantity)}</td>
                      <td className="px-4 py-2 font-mono text-[10px] text-muted">{line.reason}</td>
                    </tr>
                  ))}
                  {(plan.skipped || []).length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-6 text-center text-muted">No unverified demand in this scenario.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

        </>
      )}
      {runs.length > 0 && (tab === 'history' || !plan) && (
            <div className="rounded-none border border-line bg-paper overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-bone">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-muted">Version</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Algorithm</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Status</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Allocated</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Unmet</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Fulfilment</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Created</th>
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => (
                    <tr
                      key={run.id}
                      onClick={() => { setSelectedRunId(run.id); setLivePlan(null); setTab('lines') }}
                      className={`border-t border-line/60 cursor-pointer hover:bg-bone ${run.id === selectedRunId ? 'bg-bone' : ''}`}
                    >
                      <td className="px-4 py-2 font-mono font-medium text-ink">v{run.version}</td>
                      <td className="px-4 py-2 text-graphite">{ALGORITHM_LABELS[run.algorithm] || run.algorithm}</td>
                      <td className="px-4 py-2 text-graphite">{run.status}</td>
                      <td className="px-4 py-2 text-right text-teal">{run.resultJson?.summary ? formatNumber(run.resultJson.summary.totalAllocatedQuantity) : '—'}</td>
                      <td className="px-4 py-2 text-right text-crimson">{run.resultJson?.summary ? formatNumber(run.resultJson.summary.totalUnmetQuantity) : '—'}</td>
                      <td className="px-4 py-2 text-right font-semibold text-ink">{run.objectiveValue == null ? '—' : run.objectiveValue + '%'}</td>
                      <td className="px-4 py-2 text-muted">{formatDateTime(run.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
      )}
    </div>
  )
}
