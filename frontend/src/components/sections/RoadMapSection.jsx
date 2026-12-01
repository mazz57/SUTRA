import { Link } from 'react-router-dom'
import PageHeader from '../PageHeader.jsx'
import RoadMap from '../RoadMap.jsx'
import { Badge, EmptyState, Panel, PanelHeader, Stat, StatGrid } from '../Ui.jsx'
import { formatNumber } from '../../lib/backend.js'

const geo = ['name', 'latitude', 'longitude']

export default function RoadMapSection({ disaster, network, editor }) {
  const nodes = network?.nodes || []
  const edges = network?.edges || []
  const closed = edges.filter((edge) => !edge.isAccessible)
  const nodeName = (id) => nodes.find((node) => node.id === id)?.name || id

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <PageHeader
        code="06 · Network"
        title="Road map"
        description="Geographic view of the road graph with shortest-route planning and road maintenance."
        actions={<Link to="/simulation" className="btn">Disruption simulator →</Link>}
      />

      <StatGrid columns={3}>
        <Stat label="Road nodes" value={String(nodes.length).padStart(2, '0')} sub="mapped points" />
        <Stat label="Road edges" value={String(edges.length).padStart(2, '0')} sub="directed links" />
        <Stat label="Closed links" value={String(closed.length).padStart(2, '0')} sub={closed.length ? 'excluded from routing' : 'network clear'} tone={closed.length ? 'crimson' : 'teal'} />
      </StatGrid>

      <Panel>
        <PanelHeader eyebrow="Geography" title="Route planner" description="Pick an origin, destination and optimisation weight, then find the shortest path." />
        <div className="p-4">
          {nodes.length === 0 ? (
            <EmptyState title="No road network yet" description="Add road nodes below to start plotting routes on the map." />
          ) : (
            <RoadMap network={network} />
          )}
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHeader eyebrow="Maintenance" title="Road segments" actions={<Badge tone={closed.length ? 'crimson' : 'teal'}>{closed.length} closed</Badge>} />
          {edges.length === 0 ? (
            <EmptyState title="No road segments" description="Connect two nodes to create the first segment." />
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="table-base">
                <thead className="sticky top-0">
                  <tr>
                    <th>From → To</th>
                    <th className="text-right">Distance</th>
                    <th className="text-right">Travel</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {edges.map((edge) => (
                    <tr key={edge.id}>
                      <td className="text-ink">{nodeName(edge.sourceNodeId)} <span className="text-muted">→</span> {nodeName(edge.destinationNodeId)}</td>
                      <td className="text-right tabular-nums text-graphite">{formatNumber(edge.distanceKm)} km</td>
                      <td className="text-right tabular-nums text-graphite">{formatNumber(edge.travelTimeMin)} min</td>
                      <td><Badge tone={edge.isAccessible ? 'teal' : 'crimson'}>{edge.isAccessible ? 'Open' : 'Closed'}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel>
          <PanelHeader eyebrow="Authoring" title="Add network geometry" description="Create nodes, then connect them with directional road segments." />
          <div className="space-y-3 p-4">
            {editor('Add road node', geo, `/disasters/${disaster?.id}/road-nodes`, null, undefined, true)}
            {editor('Connect two nodes', ['sourceNodeId', 'destinationNodeId', 'distanceKm', 'travelTimeMin'], `/disasters/${disaster?.id}/road-edges`, null, nodes, true)}
            <p className="text-[11px] leading-relaxed text-muted">
              To close or restore a segment, use the <Link to="/simulation" className="text-teal underline">disruption simulator</Link> and reoptimise.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  )
}
