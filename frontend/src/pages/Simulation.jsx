import { useCallback, useEffect, useMemo, useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { apiGet, apiList, apiPatch, apiPost } from '../lib/api.js'
import { ALGORITHM_LABELS, formatNumber, getDemoDisaster } from '../lib/backend.js'

function Banner({ tone = 'error', children }) {
  const tones = {
    error: 'border-crimson/25 bg-crimson-soft text-crimson',
    info:  'border-line bg-bone text-teal',
  }
  return (
    <div className={`rounded-none border p-4 text-xs ${tones[tone]}`}>{children}</div>
  )
}

export default function Simulation() {
  const [disaster, setDisaster] = useState(null)
  const [network, setNetwork] = useState(null)
  const [resources, setResources] = useState([])
  const [comparison, setComparison] = useState(null)
  const [selectedEdgeId, setSelectedEdgeId] = useState('')
  const [activeAlgorithm, setActiveAlgorithm] = useState('CP_SAT')
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)
  const [comparing, setComparing] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const demo = await getDemoDisaster()
      if (!demo) {
        throw new Error('No disaster found. Run "npm run db:seed:demo" in backend/.')
      }
      const [networkResult, resourceResult] = await Promise.all([
        apiGet(`/disasters/${demo.id}/road-network`),
        apiList('/resources'),
      ])
      const net = networkResult.data
      const demoEdge =
        net.edges.find((edge) => edge.travelTimeMin === 13 && edge.distanceKm === 7.6) ||
        net.edges[0]

      setDisaster(demo)
      setNetwork(net)
      setResources(resourceResult)
      setSelectedEdgeId(demoEdge?.id || '')

      // Show the algorithm comparison immediately so the page is never empty.
      const compareResult = await apiPost(`/disasters/${demo.id}/allocation-compare`)
      setComparison(compareResult.data)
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

  const nodeNames = useMemo(
    () => Object.fromEntries((network?.nodes || []).map((node) => [node.id, node.name])),
    [network],
  )
  const resourceNames = useMemo(
    () => Object.fromEntries(resources.map((resource) => [resource.id, resource.name])),
    [resources],
  )

  const edgeLabel = useCallback(
    (edge) =>
      `${nodeNames[edge.sourceNodeId] || edge.sourceNodeId} → ${nodeNames[edge.destinationNodeId] || edge.destinationNodeId}`,
    [nodeNames],
  )

  const selectedEdge = network?.edges.find((edge) => edge.id === selectedEdgeId) || null
  const inaccessibleEdges = network?.edges.filter((edge) => !edge.isAccessible) || []
  const accessibleEdgeCount = network ? network.edgeCount - inaccessibleEdges.length : 0

  async function runComparison() {
    if (!disaster) return
    setComparing(true)
    setComparison(null)
    setError(null)
    try {
      const [result, graph, catalog] = await Promise.all([
        apiPost(`/disasters/${disaster.id}/allocation-compare`),
        apiGet(`/disasters/${disaster.id}/road-network`),
        apiList('/resources'),
      ])
      setNetwork(graph.data)
      setResources(catalog)
      setSelectedEdgeId(current => graph.data.edges.some(edge => edge.id === current) ? current : graph.data.edges[0]?.id || '')
      setComparison(result.data)
    } catch (err) {
      setError(err)
    } finally {
      setComparing(false)
    }
  }

  async function handleToggleEdge() {
    if (!selectedEdge) return
    setToggling(true)
    setError(null)
    try {
      const updated = await apiPatch(`/road-edges/${selectedEdge.id}`, {
        isAccessible: !selectedEdge.isAccessible,
      })
      setNetwork((previous) => ({
        ...previous,
        edges: previous.edges.map((edge) =>
          edge.id === updated.data.id ? updated.data : edge,
        ),
      }))
      await runComparison()
    } catch (err) {
      setError(err)
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <Banner tone="info">Loading road network and running the algorithm comparison…</Banner>
      </div>
    )
  }

  if (!network || !disaster) {
    return (
      <div className="p-6 space-y-3">
        <Banner>{error ? error.message : 'No disaster available.'}</Banner>
        <button onClick={load} className="rounded-sm bg-ink px-4 py-2 text-xs font-semibold text-white">
          Retry
        </button>
      </div>
    )
  }

  const bestAlgorithms = comparison?.bestByAllocatedQuantity || []
  const activeEntry =
    comparison?.algorithms.find((entry) => entry.algorithm === activeAlgorithm) ||
    comparison?.algorithms[0] ||
    null

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        code="07 · Simulation"
        title="Simulation"
        description={`${disaster.name} · disrupt the road graph and reoptimise against the live database`}
      />

      {error && <Banner>{error.message}</Banner>}

      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Road nodes',      value: network.nodeCount,      color: 'text-ink' },
          { label: 'Usable edges',    value: accessibleEdgeCount,    color: 'text-teal' },
          { label: 'Closed edges',    value: inaccessibleEdges.length, color: 'text-crimson' },
        ].map((card) => (
          <div key={card.label} className="rounded-none border border-line bg-paper p-4 text-center">
            <p className={`text-2xl font-bold ${card.color}`}>{card.value}</p>
            <p className="text-xs text-muted mt-1">{card.label}</p>
          </div>
        ))}
      </div>

      <div className="rounded-none border border-line bg-paper p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-ink">Road disruption simulator</h3>
          <p className="mt-1 text-xs text-muted">
            Close a directed link to test alternate routes and changes in fulfilment.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-0 max-w-full text-xs font-medium text-muted">
            Road link
            <select
              value={selectedEdgeId}
              onChange={(event) => setSelectedEdgeId(event.target.value)}
              className="mt-1 block w-full max-w-80 rounded-sm border border-line bg-paper px-2 py-1.5 text-xs text-ink"
            >
              {network.edges.map((edge) => (
                <option key={edge.id} value={edge.id}>
                  {edgeLabel(edge)} · {edge.distanceKm} km · {edge.travelTimeMin} min
                  {edge.isAccessible ? '' : ' (CLOSED)'}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={handleToggleEdge}
            disabled={toggling || comparing || !selectedEdge}
            className={`rounded-sm px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 ${
              selectedEdge?.isAccessible
                ? 'bg-crimson hover:bg-crimson'
                : 'bg-teal hover:bg-teal'
            }`}
          >
            {toggling
              ? 'Applying…'
              : selectedEdge?.isAccessible
                ? 'Close this road'
                : 'Restore this road'}
          </button>
          <button
            onClick={runComparison}
            disabled={comparing || toggling}
            className="rounded-sm border border-line px-4 py-2 text-xs font-semibold text-ink hover:bg-bone disabled:opacity-60"
          >
            {comparing ? 'Reoptimising…' : 'Reoptimise now'}
          </button>
          {selectedEdge && (
            <span
              className={`px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${
                selectedEdge.isAccessible
                  ? 'bg-teal-soft text-teal'
                  : 'bg-crimson-soft text-crimson'
              }`}
            >
              {selectedEdge.isAccessible ? 'OPEN' : 'CLOSED'}
            </span>
          )}
        </div>
        {inaccessibleEdges.length > 0 && (
          <p className="text-[11px] text-crimson">
            Currently closed: {inaccessibleEdges.map((edge) => edgeLabel(edge)).join(', ')}
          </p>
        )}
      </div>

      <p className="text-sm"><a className="underline" href="/shelters">Edit shelter demand</a>, then return here to compare the updated scenario. Generate a run in Allocation to save the result.</p>
      {comparing && <Banner tone="info">Reoptimising all three algorithms…</Banner>}

      {comparison && (
        <>
          <div className="grid md:grid-cols-3 gap-4">
            {comparison.algorithms.map((entry) => {
              const isBest = bestAlgorithms.includes(entry.algorithm)
              const isActive = activeEntry?.algorithm === entry.algorithm
              return (
                <button
                  key={entry.algorithm}
                  onClick={() => setActiveAlgorithm(entry.algorithm)}
                  className={`text-left rounded-none border p-4 transition-colors ${
                    isActive
                      ? 'border-signal bg-signal-soft/40'
                      : 'border-line bg-paper hover:bg-bone'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-ink">
                      {ALGORITHM_LABELS[entry.algorithm] || entry.algorithm}
                    </p>
                    {isBest && (
                      <span className="bg-teal-soft px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-teal">
                        BEST
                      </span>
                    )}
                  </div>
                  <p className="mt-3 text-2xl font-bold text-ink">
                    {entry.fulfilmentPercent}%
                  </p>
                  <p className="text-[11px] text-muted">fulfilment</p>
                  <dl className="mt-3 space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <dt className="text-muted">Allocated</dt>
                      <dd className="font-semibold text-teal">{formatNumber(entry.totalAllocatedQuantity)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted">Unmet</dt>
                      <dd className="font-semibold text-crimson">{formatNumber(entry.totalUnmetQuantity)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted">Solve time</dt>
                      <dd className="font-semibold text-graphite">
                        {entry.executionTimeMs != null ? `${entry.executionTimeMs} ms` : 'n/a'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted">Status</dt>
                      <dd className="font-semibold text-graphite">{entry.solverStatus}</dd>
                    </div>
                  </dl>
                </button>
              )
            })}
          </div>

          {activeEntry && (
            <div className="rounded-none border border-line bg-paper overflow-x-auto">
              <div className="border-b border-line/60 px-5 py-3">
                <h3 className="text-sm font-semibold text-ink">
                  Per-resource outcome · {ALGORITHM_LABELS[activeEntry.algorithm] || activeEntry.algorithm}
                </h3>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-bone">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-muted">Resource</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Required</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Allocated</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Unmet</th>
                    <th className="text-right px-4 py-3 font-medium text-muted">Skipped</th>
                    <th className="text-left px-4 py-3 font-medium text-muted">Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  {(activeEntry.perResource || []).map((line) => {
                    const verified = line.requiredQuantity - line.skippedQuantity
                    const coverage = verified ? Math.round((line.allocatedQuantity / verified) * 1000) / 10 : 0
                    return (
                      <tr key={line.resourceId} className="border-t border-line/60">
                        <td className="px-4 py-2 font-medium text-ink">
                          {resourceNames[line.resourceId] || line.resourceId}
                        </td>
                        <td className="px-4 py-2 text-right text-graphite">{formatNumber(line.requiredQuantity)}</td>
                        <td className="px-4 py-2 text-right font-semibold text-teal">{formatNumber(line.allocatedQuantity)}</td>
                        <td className="px-4 py-2 text-right text-crimson">{formatNumber(line.unmetQuantity)}</td>
                        <td className="px-4 py-2 text-right text-muted">{formatNumber(line.skippedQuantity)}</td>
                        <td className="px-4 py-2">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 rounded-full bg-line/60">
                              <div
                                className={`h-2 rounded-full ${coverage >= 100 ? 'bg-teal' : coverage >= 75 ? 'bg-amber' : 'bg-crimson'}`}
                                style={{ width: `${Math.min(coverage, 100)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-semibold text-muted">{verified ? coverage + '%' : 'No verified demand'}</span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="rounded-none border border-line bg-bone p-4 text-[11px] leading-relaxed text-graphite">
            <b>How to read this:</b> all three algorithms respect the same hard rules — never exceed
            warehouse stock, never exceed shelter demand, never use a closed road, and never return
            negative quantities. Nearest-first serves demands in priority order using the closest reachable warehouse. Proportional shares available stock across demands. CP-SAT weighs shelter priority and travel time. A closure can change travel time, the supplying warehouse, or the quantity delivered.
          </div>
        </>
      )}
    </div>
  )
}
