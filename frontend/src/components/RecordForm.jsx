import { useState } from 'react'
import { apiPatch, apiPost } from '../lib/api'

const choices = { status:['ACTIVE','CONTAINED','CLOSED'], priority:['LOW','MEDIUM','HIGH','CRITICAL'] }
const numbers = new Set(['latitude','longitude','population','capacity','requiredQuantity','currentStock','availableQuantity','distanceKm','travelTimeMin'])
const flags = new Set(['isActive','isVerified'])
const label = key => key.replace(/Id$/, '').replace(/([A-Z])/g,' $1').toLowerCase()

export default function RecordForm({ title, fields, path, row, options = [], onSaved, compact = false }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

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
      await (row ? apiPatch : apiPost)(path, body)
      if (!row) form.reset()
      setMessage('Saved.')
      setOpen(false)
      onSaved()
    } catch (err) { setMessage(err.message) }
    finally { setBusy(false) }
  }

  const isCreate = !row

  return (
    <details
      className={`group border border-line bg-paper ${compact ? '' : 'mt-0'}`}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-graphite transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-center gap-2">
          <span className={`flex h-4 w-4 shrink-0 items-center justify-center border border-line text-[11px] leading-none ${isCreate ? 'border-ink bg-ink text-paper' : ''}`}>
            {isCreate ? '+' : '✎'}
          </span>
          <span className="truncate">{title}</span>
        </span>
        <span className="shrink-0 text-[9px] text-muted transition-transform group-open:rotate-180">▼</span>
      </summary>

      <form onSubmit={submit} className="border-t border-line px-3 py-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(key => {
            const isChoice = choices[key] || key.endsWith('Id')
            return (
              <label key={key} className="field-label">
                {label(key)}
                {isChoice ? (
                  <select
                    className="field-control"
                    name={key}
                    required
                    defaultValue={row?.[key] ?? (key === 'priority' ? 'MEDIUM' : undefined)}
                  >
                    {(choices[key] || options).map(o => (
                      <option key={o.id || o} value={o.id || o}>{o.name || o}</option>
                    ))}
                  </select>
                ) : flags.has(key) ? (
                  <span className="field-check">
                    {key === 'isVerified' ? 'Verified demand' : 'Active'}
                    <input name={key} type="checkbox" defaultChecked={row?.[key] ?? true} />
                  </span>
                ) : key === 'description' ? (
                  <textarea
                    className="field-control resize-y"
                    name={key}
                    rows={2}
                    defaultValue={row?.[key] ?? ''}
                  />
                ) : (
                  <input
                    className="field-control"
                    name={key}
                    type={numbers.has(key) ? 'number' : 'text'}
                    required={key !== 'description'}
                    min={key === 'latitude' ? -90 : key === 'longitude' ? -180 : key === 'requiredQuantity' ? 1 :
                      ['capacity','currentStock','availableQuantity','population','distanceKm','travelTimeMin'].includes(key) ? 0 : undefined}
                    max={key === 'latitude' ? 90 : key === 'longitude' ? 180 : undefined}
                    step={['latitude','longitude','distanceKm','travelTimeMin'].includes(key) ? 'any' : 1}
                    defaultValue={row?.[key] ?? (['population','currentStock'].includes(key) ? 0 : '')}
                  />
                )}
              </label>
            )
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p role="status" className={`min-h-4 text-[11px] ${message === 'Saved.' ? 'text-teal' : 'text-crimson'}`}>
            {message}
          </p>
          <button type="submit" disabled={busy} className="btn btn-solid disabled:opacity-60">
            {busy ? 'Saving…' : isCreate ? 'Create' : 'Save changes'}
          </button>
        </div>
      </form>
    </details>
  )
}
