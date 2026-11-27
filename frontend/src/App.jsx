import ScenarioView from './components/ScenarioView.jsx'
import { useEffect, useState } from 'react'
import { Route, Routes } from 'react-router-dom'

import Sidebar    from './components/Sidebar.jsx'
import TopNav     from './components/TopNav.jsx'
import Allocation from './pages/Allocation.jsx'
import Simulation from './pages/Simulation.jsx'
import { apiGet } from './lib/api.js'

export default function App() {
  const [status, setStatus] = useState('checking')

  useEffect(() => {
    let cancelled = false
    async function check() {
      try {
        const report = await apiGet('/health')
        if (!cancelled) setStatus(report.status)
      } catch (error) {
        if (!cancelled) setStatus(error.code === 'DATABASE_DISCONNECTED' ? 'degraded' : 'down')
      }
    }
    check()
    const timer = setInterval(check, 30000)
    return () => { cancelled = true; clearInterval(timer) }
  }, [])

  return (
    <div className="flex h-screen overflow-hidden bg-bone">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopNav status={status} />
        <main className="grid-canvas flex-1 overflow-y-auto">
          <Routes>
            <Route path="/"           element={<ScenarioView key="Dashboard" section="Dashboard" />} />
            <Route path="/disasters"  element={<ScenarioView key="Disasters" section="Disasters" />} />
            <Route path="/shelters"   element={<ScenarioView key="Shelters" section="Shelters" />} />
            <Route path="/warehouses" element={<ScenarioView key="Warehouses" section="Warehouses" />} />
            <Route path="/allocation" element={<Allocation />} />
            <Route path="/map"        element={<ScenarioView key="MapView" section="Road map" />} />
            <Route path="/simulation" element={<Simulation />} />
            <Route path="/analytics"  element={<ScenarioView key="Analytics" section="Analytics" />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}
