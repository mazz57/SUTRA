import { useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { WAREHOUSES, SHELTERS, ROAD_EDGES } from '../lib/demo-data.js'

const priorityColor = {
  CRITICAL: '#a52f26',
  HIGH:     '#a9761c',
  MEDIUM:   '#1e5a49',
  LOW:      '#7a8177',
}

// Simple SVG map — Leaflet is available but requires a tile server.
// We plot onto a fixed canvas using linear coordinate mapping.
// Lat range ≈ 21.33–21.61 (Δ 0.28), Lon range ≈ 86.87–87.02 (Δ 0.15)

const LAT_MIN = 21.32, LAT_MAX = 21.62
const LON_MIN = 86.86, LON_MAX = 87.03

const W = 600, H = 400

function toXY(lat, lon) {
  const x = ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * W
  const y = H - ((lat - LAT_MIN) / (LAT_MAX - LAT_MIN)) * H
  return [x, y]
}

const nodeMap = {}
;[...WAREHOUSES, ...SHELTERS].forEach(n => {
  nodeMap[n.name] = toXY(n.latitude, n.longitude)
})

export default function MapView() {
  const [hover, setHover] = useState(null)

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        code="06 · Network"
        title="Map View"
        description="Road network, warehouses and shelters — DEMO Coastal Flood scenario"
      />

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs">
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-sm bg-ink" />Warehouse</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-crimson" />CRITICAL shelter</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-amber" />HIGH shelter</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 rounded-full bg-teal" />MEDIUM shelter</span>
        <span className="flex items-center gap-1.5"><span className="inline-block w-3 h-3 border-2 border-dashed border-crimson/50 rounded" />Flooded / inaccessible road</span>
      </div>

      {/* SVG map */}
      <div className="rounded-none border border-line bg-bone overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 480 }}>
          {/* Grid lines */}
          {[0.25, 0.5, 0.75].map(f => (
            <g key={f}>
              <line x1={W * f} y1={0} x2={W * f} y2={H} stroke="#d7d0c0" strokeWidth="1" />
              <line x1={0} y1={H * f} x2={W} y2={H * f} stroke="#d7d0c0" strokeWidth="1" />
            </g>
          ))}

          {/* Road edges */}
          {ROAD_EDGES.map((e, i) => {
            const [x1, y1] = nodeMap[e.from] ?? [0, 0]
            const [x2, y2] = nodeMap[e.to]   ?? [0, 0]
            return (
              <line
                key={i}
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={e.isAccessible ? '#7a8177' : '#d98a7f'}
                strokeWidth={e.isAccessible ? 2 : 2}
                strokeDasharray={e.isAccessible ? undefined : '6 4'}
                opacity={0.8}
              />
            )
          })}

          {/* Distance labels on edges */}
          {ROAD_EDGES.map((e, i) => {
            const [x1, y1] = nodeMap[e.from] ?? [0, 0]
            const [x2, y2] = nodeMap[e.to]   ?? [0, 0]
            const mx = (x1 + x2) / 2
            const my = (y1 + y2) / 2
            return (
              <text key={`lbl-${i}`} x={mx} y={my - 5} textAnchor="middle" fontSize={9} fill={e.isAccessible ? '#7a8177' : '#a52f26'}>
                {e.distanceKm} km
              </text>
            )
          })}

          {/* Warehouse nodes */}
          {WAREHOUSES.map(w => {
            const [x, y] = toXY(w.latitude, w.longitude)
            return (
              <g key={w.id}
                onMouseEnter={() => setHover({ type: 'warehouse', item: w })}
                onMouseLeave={() => setHover(null)}
                style={{ cursor: 'pointer' }}
              >
                <rect x={x - 8} y={y - 8} width={16} height={16} rx={3} fill="#171c1a" />
                <text x={x} y={y + 22} textAnchor="middle" fontSize={9} fill="#171c1a" fontWeight="600">
                  {w.name.replace('DEMO Warehouse - ', '')}
                </text>
              </g>
            )
          })}

          {/* Shelter nodes */}
          {SHELTERS.map(s => {
            const [x, y] = toXY(s.latitude, s.longitude)
            const fill   = priorityColor[s.priority]
            return (
              <g key={s.id}
                onMouseEnter={() => setHover({ type: 'shelter', item: s })}
                onMouseLeave={() => setHover(null)}
                style={{ cursor: 'pointer' }}
              >
                <circle cx={x} cy={y} r={9} fill={fill} />
                <text x={x} y={y + 22} textAnchor="middle" fontSize={9} fill="#171c1a" fontWeight="600">
                  {s.name.split(' ').slice(0, 2).join(' ')}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {/* Hover card */}
      {hover && (
        <div className="rounded-none border border-line bg-bone p-4 text-xs space-y-1">
          {hover.type === 'warehouse' ? (
            <>
              <p className="font-semibold text-ink">{hover.item.name}</p>
              <p className="text-muted">Coordinates: {hover.item.latitude}, {hover.item.longitude}</p>
              <p className="text-muted">Status: <span className="text-teal font-medium">Active</span></p>
            </>
          ) : (
            <>
              <p className="font-semibold text-ink">{hover.item.name}</p>
              <p className="text-muted">Population: {hover.item.population} / {hover.item.capacity}</p>
              <p className="text-muted">Priority: <span className="font-medium">{hover.item.priority}</span></p>
              <p className="text-muted">Coordinates: {hover.item.latitude}, {hover.item.longitude}</p>
            </>
          )}
        </div>
      )}

      {/* Inaccessible roads note */}
      <div className="rounded-none border border-crimson/25 bg-crimson-soft p-4 text-xs">
        <p className="font-semibold text-crimson mb-1">⚠ Flooded road segment</p>
        <p className="text-crimson">Central Depot → Riverside Panchayat Building (8.7 km) is inaccessible due to flooding. The optimiser re-routes via South Depot.</p>
      </div>
    </div>
  )
}
