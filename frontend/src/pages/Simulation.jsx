import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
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
} from '../components/Ui.jsx'
import { apiGet, apiList, apiPatch, apiPost } from '../lib/api.js'
import { ALGORITHM_LABELS, formatNumber, getDemoDisaster } from '../lib/backend.js'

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
    (edge) => `${nodeNames[edge.sourceNodeId] || edge.sourceNodeId} → ${nodeNames[edge.destinationNodeId] || edge.destinationNodeId}`,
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
      const updated = await apiPatch(`/road-edges/${selectedEdge.id}`, { isAccessible: !selectedEdge.isAccessible })
      setNetwork((previous) => ({
        ...previous,
        edges: previous.edges.map((edge) => edge.id === updated.data.id ? updated.data : edge),
      }))
      await runComparison()
    } catch (err) {
      setError(err)
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return <div className="p-6"><Panel><LoadingState label="Loading road network and running the algorithm comparison…" /></Panel></div>
  }

  if (!network || !disaster) {
    return (
      <div className="space-y-3 p-6">
        <ErrorNote>{error ? error.message : 'No disaster available.'}</ErrorNote>
        <button type="button" onClick={load} className="btn btn-solid">Retry</button>
      </div>
    )
  }

  const bestAlgorithms = comparison?.bestByAllocatedQuantity || []
  const activeEntry = comparison?.algorithms.find((entry) => entry.algorithm === activeAlgorithm) || comparison?.algorithms[0] || null

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        code="07 · Simulation"
        title="Simulation"
        description={`${disaster.name} · disrupt the road graph and reoptimise against the live database`}
      />

      {error && <ErrorNote>{error.message}</ErrorNote>}

      <StatGrid columns={3}>
        <Stat label="Road nodes" value={String(network.nodeCount).padStart(2, '0')} sub="mapped points" />
        <Stat label="Usable edges" value={String(accessibleEdgeCount).padStart(2, '0')} sub="open for routing" tone="teal" />
        <Stat label="Closed edges" value={String(inaccessibleEdges.length).padStart(2, '0')} sub="excluded links" tone={inaccessibleEdges.length ? 'crimson' : 'muted'} />
      </StatGrid>

      <Panel>
        <PanelHeader eyebrow="Disruption" title="Road disruption simulator" description="Close a directed link to test alternate routes and changes in fulfilment." />
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-end gap-3">
            <label className="field-label min-w-0 flex-1 sm:max-w-md">
              Road link
              <select
                value={selectedEdgeId}
                onChange={(event) => setSelectedEdgeId(event.target.value)}
                className="field-control py-1.5 text-xs"
              >
                {network.edges.map((edge) => (
                  <option key={edge.id} value={edge.id}>
                    {edgeLabel(edge)} · {edge.distanceKm} km · {edge.travelTimeMin} min{edge.isAccessible ? '' : ' (CLOSED)'}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleToggleEdge}
              disabled={toggling || comparing || !selectedEdge}
              className={`btn text-paper disabled:opacity-60 ${selectedEdge?.isAccessible ? 'border-crimson bg-crimson' : 'border-teal bg-teal'}`}
            >
              {toggling ? 'Applying…' : selectedEdge?.isAccessible ? 'Close this road' : 'Restore this road'}
            </button>
            <button
              type="button"
              onClick={runComparison}
              disabled={comparing || toggling}
              className="btn"
            >
              {comparing ? 'Reoptimising…' : 'Reoptimise now'}
            </button>
            {selectedEdge && (
              <Badge tone={selectedEdge.isAccessible ? 'teal' : 'crimson'}>{selectedEdge.isAccessible ? 'Open' : 'Closed'}</Badge>
            )}
          </div>
          {inaccessibleEdges.length > 0 && (
            <p className="text-[11px] text-crimson">Currently closed: {inaccessibleEdges.map((edge) => edgeLabel(edge)).join(', ')}</p>
          )}
          <p className="text-[11px] leading-relaxed text-muted">
            Edit <Link to="/shelters" className="text-teal underline">shelter demand</Link>, then return here to compare the updated scenario. Generate a run in Allocation to save the result.
          </p>
        </div>
      </Panel>

      {comparing && <InfoNote>Reoptimising all three algorithms…</InfoNote>}

      {!comparison && !comparing && (
        <Panel><EmptyState title="No comparison yet" description="Reoptimise to compare all three algorithms on the same inputs." /></Panel>
      )}

      {comparison && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {comparison.algorithms.map((entry) => {
              const isBest = bestAlgorithms.includes(entry.algorithm)
              const isActive = activeEntry?.algorithm === entry.algorithm
              return (
                <button
                  key={entry.algorithm}
                  type="button"
                  onClick={() => setActiveAlgorithm(entry.algorithm)}
                  className={`text-left transition-colors ${isActive ? 'border-2 border-signal bg-signal-soft/30' : 'border border-line bg-paper hover:bg-bone'}`}
                >
                  <div className="flex items-center justify-between border-b border-line/60 px-4 py-3">
                    <p className="text-sm font-bold text-ink">{ALGORITHM_LABELS[entry.algorithm] || entry.algorithm}</p>
                    {isBest && <Badge tone="teal">Best</Badge>}
                  </div>
                  <div className="px-4 py-4">
                    <div className="flex items-end gap-1">
                      <p className="font-display text-4xl leading-none text-ink">{entry.fulfilmentPercent}</p>
                      <span className="mb-0.5 font-display text-xl leading-none text-muted">%</span>
                    </div>
                    <p className="eyebrow mt-1">fulfilment</p>
                    <Progress value={entry.fulfilmentPercent} tone={entry.fulfilmentPercent >= 90 ? 'teal' : entry.fulfilmentPercent >= 75 ? 'amber' : 'crimson'} className="mt-3" />
                    <dl className="mt-3 space-y-1 text-[11px]">
                      <div className="flex justify-between"><dt className="text-muted">Allocated</dt><dd className="font-semibold text-teal">{formatNumber(entry.totalAllocatedQuantity)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Unmet</dt><dd className="font-semibold text-crimson">{formatNumber(entry.totalUnmetQuantity)}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Solve time</dt><dd className="font-semibold text-graphite">{entry.executionTimeMs != null ? `${entry.executionTimeMs} ms` : 'n/a'}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Status</dt><dd className="font-semibold text-graphite">{entry.solverStatus}</dd></div>
                    </dl>
                  </div>
                </button>
              )
            })}
          </div>

          {activeEntry && (
            <Panel>
              <PanelHeader
                eyebrow="Per-resource outcome"
                title={ALGORITHM_LABELS[activeEntry.algorithm] || activeEntry.algorithm}
                actions={<Badge tone="signal">{activeEntry.solverStatus}</Badge>}
              />
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th>Resource</th>
                      <th className="text-right">Required</th>
                      <th className="text-right">Allocated</th>
                      <th className="text-right">Unmet</th>
                      <th className="text-right">Skipped</th>
                      <th>Coverage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeEntry.perResource || []).map((line) => {
                      const verified = line.requiredQuantity - line.skippedQuantity
                      const coverage = verified ? Math.round((line.allocatedQuantity / verified) * 1000) / 10 : 0
                      return (
                        <tr key={line.resourceId}>
                          <td className="font-medium text-ink">{resourceNames[line.resourceId] || line.resourceId}</td>
                          <td className="text-right tabular-nums text-graphite">{formatNumber(line.requiredQuantity)}</td>
                          <td className="text-right font-semibold tabular-nums text-teal">{formatNumber(line.allocatedQuantity)}</td>
                          <td className="text-right tabular-nums text-crimson">{formatNumber(line.unmetQuantity)}</td>
                          <td className="text-right tabular-nums text-muted">{formatNumber(line.skippedQuantity)}</td>
                          <td>
                            <div className="flex items-center gap-2">
                              <Progress value={coverage} tone={coverage >= 100 ? 'teal' : coverage >= 75 ? 'amber' : 'crimson'} className="w-24" />
                              <span className="font-mono text-[10px] font-semibold text-muted">{verified ? coverage + '%' : 'No verified demand'}</span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <InfoNote>
            <b className="text-graphite">How to read this.</b> All three algorithms respect the same hard rules — never exceed warehouse stock, never exceed shelter demand, never use a closed road, and never return negative quantities. Nearest-first serves demands in priority order using the closest reachable warehouse. Proportional shares available stock across demands. CP-SAT weighs shelter priority and travel time. A closure can change travel time, the supplying warehouse, or the quantity delivered.
          </InfoNote>
        </>
      )}
    </div>
  )
}
