import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { apiGet, apiList } from '../lib/api'
import { getDemoDisaster } from '../lib/backend'
import RecordForm from './RecordForm'
import RoadMap from './RoadMap'

export default function ScenarioView({ section }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const location = useLocation()
  function refresh() { setRevision(n => n + 1) }
  useEffect(() => {
    let active = true
    async function load() {
      const scenarios = await apiList('/disasters')
      const disaster = await getDemoDisaster(scenarios)
      if (!disaster) return { scenarios }
      if (section === 'Disasters') return { scenarios, disaster }
      const base = '/disasters/' + disaster.id
      const filter = '?disasterId=' + disaster.id
      const [shelters, warehouses, resources, runs, network] = await Promise.all([
        ['Dashboard','Analytics','Shelters'].includes(section) ? apiList('/shelters' + filter) : [],
        ['Dashboard','Analytics','Warehouses'].includes(section) ? apiList('/warehouses' + filter) : [],
        ['Analytics','Shelters','Warehouses','Dashboard'].includes(section) ? apiList('/resources') : [],
        section === 'Dashboard' ? apiGet(base + '/allocation-runs?limit=1').then(r => r.data) :
          section === 'Analytics' ? apiList(base + '/allocation-runs') : [],
        ['Dashboard','Road map'].includes(section) ? apiGet(base + '/road-network') : { data: null },
      ])
      async function children(parents, path, key) {
        return (await Promise.all(parents.map(p => apiList(path + '?' + key + '=' + p.id)))).flat()
      }
      const [demands, inventory] = await Promise.all([
        ['Shelters','Analytics'].includes(section) ? children(shelters, '/demands', 'shelterId') : [],
        ['Warehouses','Analytics'].includes(section) ? children(warehouses, '/inventory', 'warehouseId') : [],
      ])
      return { scenarios, disaster, shelters, warehouses, resources, runs, network: network.data, demands, inventory }
    }
    load().then(value => { if (active) { setData(value); setError('') } })
      .catch(err => { if (active) setError(err.message) })
    return () => { active = false }
  }, [revision, location.key, section])
  if (error) return <div className="p-6" role="alert">{error} <button onClick={refresh}>Retry</button></div>
  if (!data) return <p className="p-6">Loading scenario…</p>
  const { scenarios, disaster, shelters, warehouses, resources, runs, network, demands, inventory } = data
  const base = '/disasters/' + disaster?.id
  const summary = runs?.[0]?.resultJson?.summary
  const latest = summary ? summary.totalAllocatedQuantity + ' allocated · ' + summary.totalUnmetQuantity + ' unmet' : runs?.length ? 'Summary unavailable for this historical run' : 'No saved plan'
  function editor(title, fields, path, row, options) {
    return <RecordForm key={path + (row?.id || '')} {...{ title, fields, path, row, options }} onSaved={refresh}/>
  }
  const disasterFields = ['name','disasterType','location','description','status']
  const geo = ['name','latitude','longitude']
  const planningDemands = demands?.filter(line => line.isVerified && shelters.some(s => s.id === line.shelterId && s.isActive)) || []
  const planningStock = inventory?.filter(line => warehouses.some(w => w.id === line.warehouseId && w.isActive)) || []
  const isShelter = section === 'Shelters'
  function facilities() {
    const type = isShelter ? 'shelters' : 'warehouses'
    const fields = isShelter ? [...geo,'population','capacity','priority','isActive'] : [...geo,'isActive']
    const children = isShelter ? 'demands' : 'inventory'
    const values = isShelter ? ['requiredQuantity','currentStock','priority','isVerified'] : ['availableQuantity']
    return <>{editor('Register ' + type.slice(0,-1), fields, base + '/' + type)}
      {editor('Create resource', ['name','unit'], '/resources')}
      {(isShelter ? shelters : warehouses).map(p => <article key={p.id}>
        <h2>{p.name}</h2>
        <p>{isShelter ? p.population + ' people / ' + p.capacity + ' capacity · ' + p.priority : p.latitude + ', ' + p.longitude}</p>
        {editor('Edit details', fields, '/' + type + '/' + p.id, p)}
        {(isShelter ? demands : inventory).filter(line => (line.shelterId || line.warehouseId) === p.id).map(line =>
          editor((resources.find(r => r.id === line.resourceId)?.name || line.resourceId) + ' · ' +
            (line.requiredQuantity ?? line.availableQuantity), values, '/' + children + '/' + line.id, line))}
        {editor('Add ' + (isShelter ? 'demand' : 'stock'), ['resourceId', ...values], '/' + type + '/' + p.id + '/' + children, null, resources)}
      </article>)}</>
  }
  return <div className="scenario-view p-6 space-y-4">
    <h1 className="font-display text-4xl">{section}</h1>
    {disaster && <p>{disaster.name} · {disaster.location}</p>}
    {section === 'Disasters' && <>
      {editor('Create scenario', disasterFields, '/disasters')}
      {scenarios.map(d => <article key={d.id}><h2>{d.name}</h2><p>{d.location} · {d.status}</p>
        <button disabled={d.id === disaster?.id} onClick={() => { sessionStorage.setItem('sutraScenario',d.id); refresh() }}>
          {d.id === disaster?.id ? 'Selected scenario' : 'Use this scenario'}</button>
        {editor('Edit scenario', disasterFields, '/disasters/' + d.id, d)}</article>)}</>}
    {!disaster && <p>Create a scenario on the <Link to="/disasters">Disasters page</Link> to begin.</p>}
    {disaster && (isShelter || section === 'Warehouses') && facilities()}
    {disaster && section === 'Road map' && <>
      <RoadMap network={network}/>
      {editor('Add road node', geo, base + '/road-nodes')}
      {editor('Connect two nodes', ['sourceNodeId','destinationNodeId','distanceKm','travelTimeMin'],base + '/road-edges',null,network.nodes)}
      <Link to="/simulation">Close or restore a directed road in Simulation →</Link></>}
    {disaster && section === 'Dashboard' && <>
      <article><h2>Scenario overview</h2><p>{shelters.length} shelters · {warehouses.length} warehouses · {network.nodes.length} road nodes</p>
      <p>{shelters.reduce((sum,s) => sum + s.population,0)} people sheltered</p></article>
      <article><h2>Latest saved plan</h2><p>{latest}</p><Link to="/allocation">Review or generate a plan →</Link></article>
      <article><h2>Latest plan shortfalls</h2>{!summary ? <p>{runs.length ? 'Shortfall details unavailable for this historical run.' : 'Generate a plan to see shortages.'}</p> : !runs[0].resultJson.unmet.length ? <p>All verified demand was fulfilled.</p> : runs[0].resultJson.unmet.map(line => <p key={line.shelterId + line.resourceId}>{runs[0].resultJson.shelters?.find(s => s.id === line.shelterId)?.name || shelters.find(s => s.id === line.shelterId)?.name || line.shelterId} · {resources.find(r => r.id === line.resourceId)?.name || line.resourceId} · {line.unmetQuantity} unmet</p>)}</article>
      <article><h2>Shelter occupancy</h2>{shelters.map(s => <p key={s.id}>{s.name} · {s.population} / {s.capacity}</p>)}</article></>}
    {disaster && section === 'Analytics' && <>
      <article><h2>Allocation history</h2><p>{runs.length} saved runs · {latest}</p>
      {runs.map(r => <p key={r.id}>v{r.version} · {r.algorithm} · {r.status} · allocated {r.resultJson?.summary?.totalAllocatedQuantity ?? 'unavailable'} · unmet {r.resultJson?.summary?.totalUnmetQuantity ?? 'unavailable'}</p>)}</article>
      <article><h2>Verified demand and available stock at active facilities</h2>
      <ResponsiveContainer width="100%" height={320}><BarChart layout="vertical" data={resources.map(r => ({
        name:r.name, Demand:planningDemands.filter(d => d.resourceId === r.id).reduce((s,d) => s+d.requiredQuantity,0),
        Stock:planningStock.filter(i => i.resourceId === r.id).reduce((s,i) => s+i.availableQuantity,0)
      }))}><XAxis type="number"/><YAxis type="category" dataKey="name" width={160}/><Tooltip/><Legend/><Bar dataKey="Demand" fill="#a9761c"/><Bar dataKey="Stock" fill="#1e5a49"/></BarChart></ResponsiveContainer></article>
      <Link to="/simulation">Compare algorithms on identical inputs →</Link></>}
  </div>
}
