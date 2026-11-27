import { useState } from 'react'
import PageHeader from '../components/PageHeader.jsx'
import { WAREHOUSES, INVENTORY, RESOURCES } from '../lib/demo-data.js'

export default function Warehouses() {
  const [selected, setSelected] = useState(WAREHOUSES[0].id)

  const warehouse = WAREHOUSES.find(w => w.id === selected)
  const stock     = INVENTORY.filter(i => i.warehouseId === selected)

  const totalUnits = stock.reduce((a, i) => a + i.availableQuantity, 0)

  return (
    <div className="p-6 space-y-6">
      <PageHeader
        code="04 · Supply"
        title="Warehouses"
        description="Supply depots and current inventory levels"
      />

      {/* Summary row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {WAREHOUSES.map(w => {
          const units = INVENTORY.filter(i => i.warehouseId === w.id).reduce((a, i) => a + i.availableQuantity, 0)
          return (
            <button
              key={w.id}
              onClick={() => setSelected(w.id)}
              className={`text-left rounded-none border p-4 transition-colors ${selected === w.id ? 'border-signal bg-bone' : 'border-line bg-paper hover:bg-bone'}`}
            >
              <p className="text-sm font-semibold text-ink">{w.name}</p>
              <p className="mt-1 text-2xl font-bold text-teal">{units.toLocaleString()}</p>
              <p className="text-[10px] text-muted">total units · {w.latitude.toFixed(3)}, {w.longitude.toFixed(3)}</p>
              <span className={`mt-2 inline-block px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${w.isActive ? 'bg-teal-soft text-teal' : 'bg-line/60 text-muted'}`}>
                {w.isActive ? 'Active' : 'Closed'}
              </span>
            </button>
          )
        })}
      </div>

      {/* Inventory detail */}
      <div className="rounded-none border border-line bg-paper p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-ink">{warehouse.name} — Inventory</h3>
          <p className="text-xs text-muted">{totalUnits.toLocaleString()} units total</p>
        </div>

        <div className="space-y-3">
          {stock.map(item => {
            const allMax = Math.max(...INVENTORY.filter(i => i.resourceId === item.resourceId).map(i => i.availableQuantity))
            const pct    = Math.round((item.availableQuantity / allMax) * 100)
            return (
              <div key={item.id}>
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-medium text-ink">{item.resourceName}</p>
                  <p className="text-xs text-muted">{item.availableQuantity.toLocaleString()} {item.unit}</p>
                </div>
                <div className="w-full bg-line/60 rounded-full h-2">
                  <div className="bg-teal h-2 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Comparison table */}
      <div className="rounded-none border border-line bg-paper p-5">
        <h3 className="text-sm font-semibold text-ink mb-3">Inventory Comparison</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-line/60">
                <th className="text-left pb-2 font-medium text-muted">Resource</th>
                {WAREHOUSES.map(w => (
                  <th key={w.id} className="text-right pb-2 font-medium text-muted">{w.name}</th>
                ))}
                <th className="text-right pb-2 font-medium text-muted">Total</th>
              </tr>
            </thead>
            <tbody>
              {RESOURCES.map(r => {
                const cols = WAREHOUSES.map(w =>
                  INVENTORY.find(i => i.warehouseId === w.id && i.resourceId === r.id)?.availableQuantity ?? 0
                )
                const total = cols.reduce((a, v) => a + v, 0)
                return (
                  <tr key={r.id} className="border-b border-line/50 last:border-0">
                    <td className="py-2 font-medium text-ink">{r.name}</td>
                    {cols.map((v, i) => (
                      <td key={i} className="py-2 text-right text-graphite">{v.toLocaleString()}</td>
                    ))}
                    <td className="py-2 text-right font-semibold text-ink">{total.toLocaleString()}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
