import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../PageHeader.jsx'
import { ALGORITHM_LABELS, formatDateTime, formatNumber } from '../../lib/backend.js'
import { Badge, EmptyState, Panel, PanelHeader, Stat, StatGrid, StatusBadge } from '../Ui.jsx'

export default function AnalyticsSection({ disaster, runs = [], resources = [], demands = [], inventory = [] }) {
  const latest = runs[0] || null
  const summary = latest?.resultJson?.summary || null
  const verified = demands.filter((line) => line.isVerified)

  const breakdown = resources.map((resource) => ({
    name: resource.name,
    Demand: verified.filter((line) => line.resourceId === resource.id).reduce((sum, line) => sum + (line.requiredQuantity || 0), 0),
    Stock: inventory.filter((line) => line.resourceId === resource.id).reduce((sum, line) => sum + (line.availableQuantity || 0), 0),
  }))

  const history = [...runs].reverse().map((run) => ({
    version: `v${run.version}`,
    Fulfilment: run.objectiveValue ?? 0,
    Allocated: run.resultJson?.summary?.totalAllocatedQuantity ?? 0,
  }))

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        code="08 · Analytics"
        title="Analytics & history"
        description="Fulfilment history, saved runs and demand-versus-stock position."
        actions={<Link to="/simulation" className="btn">Compare algorithms →</Link>}
      />

      <StatGrid columns={4}>
        <Stat label="Saved runs" value={String(runs.length).padStart(2, '0')} sub={disaster?.name ? 'for this scenario' : 'all scenarios'} />
        <Stat label="Latest allocated" value={formatNumber(summary?.totalAllocatedQuantity)} sub={latest ? `v${latest.version}` : 'no plan'} tone="teal" />
        <Stat label="Latest unmet" value={formatNumber(summary?.totalUnmetQuantity)} sub={latest ? ALGORITHM_LABELS[latest.algorithm] || latest.algorithm : 'no plan'} tone="crimson" />
        <Stat label="Fulfilment" value={latest?.objectiveValue != null ? `${latest.objectiveValue}%` : '—'} sub="priority-weighted" tone={latest?.objectiveValue >= 90 ? 'teal' : 'amber'} />
      </StatGrid>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHeader eyebrow="Trend" title="Fulfilment by run" description="Priority-weighted fulfilment across saved allocation versions." />
          <div className="p-4">
            {history.length === 0 ? (
              <EmptyState title="No runs recorded" description="Generate an allocation run to start building history." action={<Link to="/allocation" className="btn btn-solid">Run allocation</Link>} />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={history} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ddcf" vertical={false} />
                  <XAxis dataKey="version" tick={{ fontSize: 10, fill: '#7a8177' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#7a8177' }} unit="%" />
                  <Tooltip formatter={(value, key) => [key === 'Fulfilment' ? `${value}%` : formatNumber(value), key]} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="Fulfilment" fill="#1e5a49" radius={[2, 2, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader eyebrow="Balance" title="Demand vs stock" description="Verified demand compared with available inventory per resource." />
          <div className="p-4">
            {breakdown.length === 0 ? (
              <EmptyState title="No resources" description="Create resources to compare demand and stock." />
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart layout="vertical" data={breakdown} margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e3ddcf" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#7a8177' }} />
                  <YAxis type="category" dataKey="name" width={128} tick={{ fontSize: 9, fill: '#4c534d' }} />
                  <Tooltip formatter={(value) => formatNumber(value)} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="Demand" fill="#a9761c" radius={[0, 2, 2, 0]} isAnimationActive={false} />
                  <Bar dataKey="Stock" fill="#1e5a49" radius={[0, 2, 2, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHeader eyebrow="Ledger" title="Run history" actions={<Badge tone="signal">{runs.length} saved</Badge>} />
        {runs.length === 0 ? (
          <EmptyState title="No historical runs" description="Every allocation run is preserved here with its totals and status." />
        ) : (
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
                  <tr key={run.id}>
                    <td className="font-mono font-medium text-ink">v{run.version}</td>
                    <td className="text-graphite">{ALGORITHM_LABELS[run.algorithm] || run.algorithm}</td>
                    <td><StatusBadge status={run.status} /></td>
                    <td className="text-right tabular-nums text-teal">{run.resultJson?.summary ? formatNumber(run.resultJson.summary.totalAllocatedQuantity) : '—'}</td>
                    <td className="text-right tabular-nums text-crimson">{run.resultJson?.summary ? formatNumber(run.resultJson.summary.totalUnmetQuantity) : '—'}</td>
                    <td className="text-right font-semibold tabular-nums text-ink">{run.objectiveValue == null ? '—' : `${run.objectiveValue}%`}</td>
                    <td className="text-[11px] text-muted">{formatDateTime(run.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  )
}
