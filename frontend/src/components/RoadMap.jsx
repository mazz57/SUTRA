import { useState } from 'react'
import { apiPost } from '../lib/api'
import { MapContainer, TileLayer, CircleMarker, Polyline, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

export default function RoadMap({ network }) {
  const {nodes, edges} = network
  const [route, setRoute] = useState(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function findRoute(event) {
    event.preventDefault()
    const request = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setMessage('')
    setRoute(null)
    try {
      const result = await apiPost('/disasters/' + network.disasterId + '/shortest-route', request)
      setRoute(result.data)
    } catch (err) { setMessage(err.message) }
    finally { setBusy(false) }
  }
  if (!nodes.length) return <p>Add a road node to begin plotting this scenario.</p>
  const byId = new Map(nodes.map(n => [n.id,n]))
  const point = n => [n.latitude,n.longitude]
  return <div className="space-y-3">
    <form onSubmit={findRoute} onChange={() => { setRoute(null); setMessage('') }}>
      <fieldset disabled={busy} className="flex flex-wrap items-end gap-3">
        {[['sourceNodeId','Origin'],['destinationNodeId','Destination']].map(([name,label],i) => (
          <label key={name} className="field-label min-w-0 flex-1 sm:max-w-56">
            {label}
            <select name={name} defaultValue={nodes[i]?.id} className="field-control py-1.5 text-xs">
              {nodes.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
            </select>
          </label>
        ))}
        <label className="field-label min-w-0 flex-1 sm:max-w-40">
          Minimise
          <select name="weight" className="field-control py-1.5 text-xs">
            <option value="distanceKm">Distance</option>
            <option value="travelTimeMin">Travel time</option>
          </select>
        </label>
        <button type="submit" className="btn btn-solid" disabled={busy}>{busy ? 'Calculating…' : 'Find route'}</button>
      </fieldset>
    </form>
    {message && <p role="alert" className="border border-crimson/25 bg-crimson-soft px-3 py-2 text-xs text-crimson">{message}</p>}
    {route && <p role="status" className="border border-line bg-bone px-3 py-2 text-xs text-graphite">{route.nodePath.map(id => byId.get(id)?.name).join(' → ')} · <b className="text-ink">{route.totalDistanceKm} km</b> · <b className="text-ink">{route.totalTravelTimeMin} min</b></p>}
    <MapContainer key={nodes.map(n => n.id).join(',')} bounds={nodes.map(point)} boundsOptions={{maxZoom:14,padding:[25,25]}} style={{height:420,zIndex:0}}>
    <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'/>
    {edges.map(e => {
      const from = byId.get(e.sourceNodeId), to = byId.get(e.destinationNodeId)
      return <Polyline key={e.id} positions={[point(from),point(to)]} pathOptions={{color:e.isAccessible ? '#1e5a49':'#a52f26',dashArray:e.isAccessible ? undefined:'6 4'}}>
        <Popup>{from.name} → {to.name} · {e.distanceKm} km · {e.travelTimeMin} min · {e.isAccessible ? 'Open':'Closed'}</Popup></Polyline>
    })}
    {route && route.nodePath.length > 1 && <Polyline positions={route.nodePath.map(id => point(byId.get(id)))} pathOptions={{color:"#285fb3",weight:6}}/>}
    {nodes.map(n => <CircleMarker key={n.id} center={point(n)} radius={6}><Popup>{n.name}</Popup></CircleMarker>)}
  </MapContainer></div>
}
