import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import { DISASTER, SHELTERS, WAREHOUSES } from '../lib/demo-data.js'

const statusColor = {
  ACTIVE:    'bg-crimson-soft text-crimson',
  CONTAINED: 'bg-amber-soft text-amber',
  CLOSED:    'bg-line/60 text-muted',
}

// Simulate a small list — the real app would paginate API results
const DISASTERS = [
  { ...DISASTER },
  { id: 'd-002', name: 'DEMO Cyclone Preparedness — Odisha Coast', disasterType: 'CYCLONE', location: 'Demo Odisha Coast (fictional)', status: 'CONTAINED', createdAt: '2026-11-01T08:00:00Z' },
  { id: 'd-003', name: 'DEMO River Flash Flood — Brahmaputra',      disasterType: 'FLOOD',   location: 'Demo Assam (fictional)',       status: 'CLOSED',    createdAt: '2026-10-20T10:00:00Z' },
]

function fmt(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function Disasters() {
  const [selected, setSelected] = useState(DISASTER.id)
  const active = DISASTERS.find(d => d.id === selected)

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        code="02 · Incidents"
        title="Disasters"
        description="All disaster scenarios in the system"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* List */}
        <div className="lg:col-span-1 space-y-2">
          {DISASTERS.map(d => (
            <button
              key={d.id}
              onClick={() => setSelected(d.id)}
              className={`w-full text-left rounded-none border p-4 transition-colors ${selected === d.id ? 'border-signal bg-bone' : 'border-line bg-paper hover:bg-bone'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-ink leading-snug">{d.name}</p>
                <span className={`shrink-0 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${statusColor[d.status]}`}>
                  {d.status}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">{d.disasterType} · {fmt(d.createdAt)}</p>
              <p className="text-xs text-muted truncate">{d.location}</p>
            </button>
          ))}
        </div>

        {/* Detail */}
        <div className="lg:col-span-2 rounded-none border border-line bg-paper p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-ink">{active.name}</h3>
              <p className="mt-1 text-xs text-muted">{active.location}</p>
            </div>
            <span className={`shrink-0 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${statusColor[active.status]}`}>
              {active.status}
            </span>
          </div>

          {active.description && (
            <p className="text-sm text-graphite leading-relaxed">{active.description}</p>
          )}

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { label: 'Type',      value: active.disasterType },
              { label: 'Created',   value: fmt(active.createdAt) },
              { label: 'Status',    value: active.status },
            ].map(item => (
              <div key={item.label} className="rounded-sm bg-bone p-3">
                <dt className="text-[10px] font-medium text-muted uppercase tracking-wide">{item.label}</dt>
                <dd className="mt-1 text-sm font-semibold text-ink">{item.value}</dd>
              </div>
            ))}
          </dl>

          {active.id === DISASTER.id && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-none border border-line bg-bone p-4">
                  <p className="text-xs font-medium text-muted mb-3">Shelters ({SHELTERS.length})</p>
                  {SHELTERS.map(s => (
                    <div key={s.id} className="flex items-center justify-between py-1 border-b border-line/60 last:border-0">
                      <p className="text-xs text-ink truncate">{s.name}</p>
                      <span className="text-[10px] text-muted ml-2 shrink-0">{s.population} ppl</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-none border border-line bg-bone p-4">
                  <p className="text-xs font-medium text-muted mb-3">Warehouses ({WAREHOUSES.length})</p>
                  {WAREHOUSES.map(w => (
                    <div key={w.id} className="flex items-center justify-between py-1 border-b border-line/60 last:border-0">
                      <p className="text-xs text-ink truncate">{w.name}</p>
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${w.isActive ? 'bg-teal-soft text-teal' : 'bg-line/60 text-muted'}`}>
                        {w.isActive ? 'Active' : 'Closed'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-3">
                <Link to="/shelters"   className="rounded-sm border border-line bg-bone px-4 py-2 text-xs font-medium text-teal hover:bg-signal-soft">View Shelters</Link>
                <Link to="/warehouses" className="rounded-sm border border-line bg-bone px-4 py-2 text-xs font-medium text-teal hover:bg-signal-soft">View Warehouses</Link>
                <Link to="/map"        className="rounded-sm border border-line bg-bone px-4 py-2 text-xs font-medium text-teal hover:bg-signal-soft">Open Map</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
