import { useState } from 'react'
import { apiPatch, apiPost } from '../lib/api'

const choices = { status:['ACTIVE','CONTAINED','CLOSED'], priority:['LOW','MEDIUM','HIGH','CRITICAL'] }
const numbers = new Set(['latitude','longitude','population','capacity','requiredQuantity','currentStock','availableQuantity','distanceKm','travelTimeMin'])
const flags = new Set(['isActive','isVerified'])
const label = key => key.replace(/Id$/, '').replace(/([A-Z])/g,' $1').toLowerCase()

export default function RecordForm({ title, fields, path, row, options = [], onSaved }) {
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const body = {}
    for (const key of fields) {
      const input = form.elements.namedItem(key)
      body[key] = flags.has(key) ? input.checked : numbers.has(key) ? Number(input.value) : input.value.trim()
    }
    setBusy(true)
    try {
      await (row ? apiPatch : apiPost)(path,body)
      if (!row) form.reset()
      setMessage('Saved.')
      onSaved()
    } catch (err) { setMessage(err.message) }
    finally { setBusy(false) }
  }
  return <details><summary>{title}</summary><form onSubmit={submit}>
    {fields.map(key => <label key={key}>{label(key)}
      {choices[key] || key.endsWith('Id') ? <select name={key} required defaultValue={row?.[key] ?? (key === 'priority' ? 'MEDIUM' : undefined)}>
        {(choices[key] || options).map(o => <option key={o.id || o} value={o.id || o}>{o.name || o}</option>)}</select> :
        flags.has(key) ? <input name={key} type="checkbox" defaultChecked={row?.[key] ?? true}/> :
        <input name={key} type={numbers.has(key) ? 'number' : 'text'} required={key !== 'description'}
          min={key === 'latitude' ? -90 : key === 'longitude' ? -180 : key === 'requiredQuantity' ? 1 :
            ['capacity','currentStock','availableQuantity','population','distanceKm','travelTimeMin'].includes(key) ? 0 : undefined}
          max={key === 'latitude' ? 90 : key === 'longitude' ? 180 : undefined}
          step={['latitude','longitude','distanceKm','travelTimeMin'].includes(key) ? 'any' : 1}
          defaultValue={row?.[key] ?? (['population','currentStock'].includes(key) ? 0 : '')}/>}
    </label>)}<button disabled={busy}>{busy ? 'Saving…' : 'Save'}</button><span role="status">{message}</span>
  </form></details>
}
