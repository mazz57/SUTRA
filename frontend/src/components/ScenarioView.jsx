import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiGet, apiList } from '../lib/api'
import { getDemoDisaster } from '../lib/backend'
import RecordForm from './RecordForm'
import { EmptyState, ErrorNote, LoadingState } from './Ui'
import AnalyticsSection from './sections/AnalyticsSection'
import DashboardSection from './sections/DashboardSection'
import DisastersSection from './sections/DisastersSection'
import FacilitiesSection from './sections/FacilitiesSection'
import RoadMapSection from './sections/RoadMapSection'

export default function ScenarioView({ section }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)

  function refresh() { setRevision((value) => value + 1) }

  useEffect(() => {
    let active = true
    async function load() {
      const scenarios = await apiList('/disasters')
      const disaster = await getDemoDisaster(scenarios)
      if (!disaster) return { scenarios }

      const base = '/disasters/' + disaster.id
      const filter = '?disasterId=' + disaster.id
      const needsFacilities = ['Dashboard', 'Analytics', 'Shelters', 'Warehouses', 'Disasters'].includes(section)
      const needsResources = ['Dashboard', 'Analytics', 'Shelters', 'Warehouses'].includes(section)

      const [shelters, warehouses, resources, runs, network] = await Promise.all([
        needsFacilities ? apiList('/shelters' + filter) : [],
        needsFacilities ? apiList('/warehouses' + filter) : [],
        needsResources ? apiList('/resources') : [],
        section === 'Dashboard' ? apiGet(base + '/allocation-runs?limit=1').then((result) => result.data) :
          section === 'Analytics' ? apiList(base + '/allocation-runs') : [],
        ['Dashboard', 'Road map'].includes(section) ? apiGet(base + '/road-network') : { data: null },
      ])

      async function children(parents, path, key) {
        return (await Promise.all(parents.map((parent) => apiList(path + '?' + key + '=' + parent.id)))).flat()
      }

      const [demands, inventory] = await Promise.all([
        ['Shelters', 'Analytics'].includes(section) ? children(shelters, '/demands', 'shelterId') : [],
        ['Warehouses', 'Analytics', 'Dashboard'].includes(section) ? children(warehouses, '/inventory', 'warehouseId') : [],
      ])

      return { scenarios, disaster, shelters, warehouses, resources, runs, network: network.data, demands, inventory }
    }
    load()
      .then((value) => { if (active) { setData(value); setError('') } })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [revision, section])

  function editor(title, fields, path, row, options, compact = false) {
    return (
      <RecordForm
        key={path + (row?.id || '') + (compact ? ':c' : ':f')}
        title={title}
        fields={fields}
        path={path}
        row={row}
        options={options}
        compact={compact}
        onSaved={refresh}
      />
    )
  }

  if (error) {
    return (
      <div className="space-y-3 p-6">
        <ErrorNote>{error}</ErrorNote>
        <button type="button" onClick={refresh} className="btn btn-solid">Retry</button>
      </div>
    )
  }

  if (!data) {
    return <div className="p-6"><LoadingState label="Loading scenario…" /></div>
  }

  const { scenarios, disaster, shelters = [], warehouses = [], resources = [], runs = [], network, demands = [], inventory = [] } = data

  if (!disaster && section !== 'Disasters') {
    return (
      <div className="p-6">
        <EmptyState
          title="No scenario selected"
          description="Create a disaster scenario to begin planning relief operations."
          action={<Link to="/disasters" className="btn btn-solid">Go to Disasters</Link>}
        />
      </div>
    )
  }

  if (section === 'Disasters') {
    return (
      <DisastersSection
        scenarios={scenarios}
        disaster={disaster}
        shelters={shelters}
        warehouses={warehouses}
        editor={editor}
        onSelect={() => refresh()}
      />
    )
  }

  if (section === 'Shelters' || section === 'Warehouses') {
    return (
      <FacilitiesSection
        section={section}
        disaster={disaster}
        shelters={shelters}
        warehouses={warehouses}
        resources={resources}
        demands={demands}
        inventory={inventory}
        editor={editor}
      />
    )
  }

  if (section === 'Road map') {
    return <RoadMapSection disaster={disaster} network={network} editor={editor} />
  }

  if (section === 'Analytics') {
    return (
      <AnalyticsSection
        disaster={disaster}
        runs={runs}
        resources={resources}
        demands={demands}
        inventory={inventory}
      />
    )
  }

  return (
    <DashboardSection
      disaster={disaster}
      shelters={shelters}
      warehouses={warehouses}
      resources={resources}
      runs={runs}
      network={network}
      inventory={inventory}
    />
  )
}
