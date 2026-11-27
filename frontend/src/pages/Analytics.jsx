import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  LineChart, Line, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts'
import PageHeader from '../components/PageHeader.jsx'
import {
  HISTORY, ALGORITHM_COMPARISON, DEMANDS, RESOURCES, SHELTERS,
} from '../lib/demo-data.js'

// Resource demand vs stock breakdown
const resourceBreakdown = RESOURCES.map(r => {
  const rows     = DEMANDS.filter(d => d.resourceId === r.id)
  const required = rows.reduce((a, d) => a + d.requiredQuantity, 0)
  const stock    = rows.reduce((a, d) => a + d.currentStock,     0)
  return { name: r.name.replace('DEMO ', ''), required, stock, gap: required - stock }
})

// Shelter population pie
const PIE_COLORS = ['#a52f26', '#a9761c', '#1e5a49', '#4c534d']

export default function Analytics() {
  return (
    <div className="p-6 space-y-6">
      <PageHeader
        code="08 · Analytics"
        title="Analytics & History"
        description="Fulfilment trends, algorithm comparison and demand breakdown"
      />

      {/* KPI strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Latest fulfilment', value: '94.3%',   color: 'text-teal' },
          { label: 'Avg (7 days)',      value: '84.1%',   color: 'text-teal'    },
          { label: 'Trend',             value: '+22.3pp', color: 'text-teal' },
          { label: 'Runs recorded',     value: '7',       color: 'text-ink'   },
        ].map(k => (
          <div key={k.label} className="rounded-none border border-line bg-paper p-4 text-center">
            <p className={`text-2xl font-bold ${k.color}`}>{k.value}</p>
            <p className="text-xs text-muted mt-1">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Fulfilment trend */}
      <div className="rounded-none border border-line bg-paper p-5">
        <h3 className="text-sm font-semibold text-ink mb-4">Demand Fulfilment — 7-day Trend</h3>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={HISTORY} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3ddcf" />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#7a8177' }} />
            <YAxis domain={[60, 100]} tick={{ fontSize: 11, fill: '#7a8177' }} unit="%" />
            <Tooltip formatter={v => `${v}%`} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Line type="monotone" dataKey="fulfilled" name="Fulfilled %" stroke="#1e5a49" strokeWidth={2} dot={{ r: 3 }} />
            <Line type="monotone" dataKey="unmet"     name="Unmet %"     stroke="#a52f26" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Two column */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Resource demand vs stock */}
        <div className="rounded-none border border-line bg-paper p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Demand vs Current Stock</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={resourceBreakdown} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e3ddcf" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#7a8177' }} />
              <YAxis tick={{ fontSize: 10, fill: '#7a8177' }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Bar dataKey="required" name="Required" fill="#7a8177" radius={[2,2,0,0]} />
              <Bar dataKey="stock"    name="In stock"  fill="#2c7a63" radius={[2,2,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Shelter population pie */}
        <div className="rounded-none border border-line bg-paper p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Population by Shelter</h3>
          <div className="flex items-center gap-4">
            <ResponsiveContainer width={180} height={180}>
              <PieChart>
                <Pie
                  data={SHELTERS.map(s => ({ name: s.name, value: s.population }))}
                  cx="50%" cy="50%" innerRadius={45} outerRadius={75}
                  paddingAngle={3} dataKey="value"
                >
                  {SHELTERS.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                </Pie>
                <Tooltip formatter={v => `${v} people`} />
              </PieChart>
            </ResponsiveContainer>
            <div className="text-xs space-y-2">
              {SHELTERS.map((s, i) => (
                <div key={s.id} className="flex items-center gap-2">
                  <span className="inline-block w-3 h-3 rounded-sm shrink-0" style={{ background: PIE_COLORS[i] }} />
                  <span className="text-graphite leading-tight">{s.name}<br /><b>{s.population}</b> people</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Algorithm comparison */}
      <div className="rounded-none border border-line bg-paper p-5">
        <h3 className="text-sm font-semibold text-ink mb-4">Algorithm Comparison</h3>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={ALGORITHM_COMPARISON} layout="vertical" margin={{ top: 0, right: 48, left: 80, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3ddcf" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11, fill: '#7a8177' }} unit="%" />
            <YAxis type="category" dataKey="algorithm" tick={{ fontSize: 11, fill: '#171c1a' }} />
            <Tooltip formatter={v => `${v}%`} />
            <Bar dataKey="score" name="Fulfilment %" radius={[0,4,4,0]} fill="#1e5a49">
              {ALGORITHM_COMPARISON.map((a, i) => (
                <Cell key={i} fill={i === 2 ? '#1e5a49' : i === 1 ? '#1e5a49' : '#7a8177'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-line/60">
                <th className="text-left pb-2 font-medium text-muted">Algorithm</th>
                <th className="text-right pb-2 font-medium text-muted">Fulfilment</th>
                <th className="text-right pb-2 font-medium text-muted">Time</th>
                <th className="text-right pb-2 font-medium text-muted">Feasible</th>
              </tr>
            </thead>
            <tbody>
              {ALGORITHM_COMPARISON.map(a => (
                <tr key={a.algorithm} className="border-b border-line/50">
                  <td className="py-2 font-medium text-ink">{a.algorithm}</td>
                  <td className="py-2 text-right font-bold text-teal">{a.score}%</td>
                  <td className="py-2 text-right text-graphite">{a.timeMs} ms</td>
                  <td className="py-2 text-right text-teal">{a.feasible ? '✓' : '✗'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
