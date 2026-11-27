import { useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { SHELTERS, DEMANDS } from '../lib/demo-data.js'

const priorityColor = {
  CRITICAL: 'bg-crimson-soft text-crimson',
  HIGH:     'bg-amber-soft text-amber',
  MEDIUM:   'bg-teal-soft text-teal',
  LOW:      'bg-line/60 text-muted',
}

export default function Shelters() {
  const [selected, setSelected] = useState(SHELTERS[0].id)

  const shelter  = SHELTERS.find(s => s.id === selected)
  const demands  = DEMANDS.filter(d => d.shelterId === selected)
  const occupPct = Math.round((shelter.population / shelter.capacity) * 100)

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        code="03 · Shelters"
        title="Shelters"
        description="Shelter locations, occupancy and resource demands"
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* List */}
        <div className="space-y-2">
          {SHELTERS.map(s => {
            const pct = Math.round((s.population / s.capacity) * 100)
            return (
              <button
                key={s.id}
                onClick={() => setSelected(s.id)}
                className={`w-full text-left rounded-none border p-4 transition-colors ${selected === s.id ? 'border-signal bg-bone' : 'border-line bg-paper hover:bg-bone'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-ink leading-snug">{s.name}</p>
                  <span className={`shrink-0 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${priorityColor[s.priority]}`}>
                    {s.priority}
                  </span>
                </div>
                <div className="mt-2 w-full bg-line rounded-full h-1.5">
                  <div
                    className={`h-1.5 rounded-full ${pct >= 90 ? 'bg-crimson' : pct >= 70 ? 'bg-amber' : 'bg-teal'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 text-[10px] text-muted">{s.population} / {s.capacity} · {pct}% full</p>
              </button>
            )
          })}
        </div>

        {/* Detail */}
        <div className="lg:col-span-2 space-y-4">

          {/* Info card */}
          <div className="rounded-none border border-line bg-paper p-5">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-base font-bold text-ink">{shelter.name}</h3>
                <p className="text-xs text-muted mt-0.5">{shelter.latitude.toFixed(3)}, {shelter.longitude.toFixed(3)}</p>
              </div>
              <span className={`px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${priorityColor[shelter.priority]}`}>
                {shelter.priority}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="rounded-sm bg-bone p-3 text-center">
                <p className="text-2xl font-bold text-teal">{shelter.population}</p>
                <p className="text-[10px] text-muted mt-0.5">People</p>
              </div>
              <div className="rounded-sm bg-bone p-3 text-center">
                <p className="text-2xl font-bold text-ink">{shelter.capacity}</p>
                <p className="text-[10px] text-muted mt-0.5">Capacity</p>
              </div>
              <div className="rounded-sm bg-bone p-3 text-center">
                <p className={`text-2xl font-bold ${occupPct >= 90 ? 'text-crimson' : occupPct >= 70 ? 'text-amber' : 'text-teal'}`}>
                  {occupPct}%
                </p>
                <p className="text-[10px] text-muted mt-0.5">Occupancy</p>
              </div>
            </div>
          </div>

          {/* Demand table */}
          <div className="rounded-none border border-line bg-paper p-5">
            <h4 className="text-sm font-semibold text-ink mb-3">Resource Demands</h4>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-line/60">
                  <th className="text-left pb-2 font-medium text-muted">Resource</th>
                  <th className="text-right pb-2 font-medium text-muted">Required</th>
                  <th className="text-right pb-2 font-medium text-muted">In stock</th>
                  <th className="text-right pb-2 font-medium text-muted">Gap</th>
                  <th className="pb-2"></th>
                </tr>
              </thead>
              <tbody>
                {demands.map(d => (
                  <tr key={d.id} className="border-b border-line/50 last:border-0">
                    <td className="py-2 font-medium text-ink">{d.resourceName}</td>
                    <td className="py-2 text-right text-graphite">{d.requiredQuantity} {d.unit}</td>
                    <td className="py-2 text-right text-graphite">{d.currentStock} {d.unit}</td>
                    <td className={`py-2 text-right font-semibold ${d.gap > 0 ? 'text-crimson' : 'text-teal'}`}>
                      {d.gap > 0 ? `−${d.gap}` : '✓'}
                    </td>
                    <td className="py-2 pl-3">
                      <div className="w-20 bg-line/60 rounded-full h-1.5">
                        <div
                          className={`h-1.5 rounded-full ${d.gap > 0 ? 'bg-amber' : 'bg-teal'}`}
                          style={{ width: `${Math.min(100, Math.round((d.currentStock / d.requiredQuantity) * 100))}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
