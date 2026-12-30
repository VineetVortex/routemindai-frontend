import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import DashboardLayout from './components/layout/DashboardLayout'
import Dashboard from './pages/Dashboard'
import NetworkMap from './pages/NetworkMap'
import Ports from './pages/Ports'
import RoutesPage from './pages/Routes'
import Settings from './pages/Settings'

const Intelligence=lazy(()=>import('./pages/Intelligence'))
const ShipmentDesk = lazy(() => import('./pages/ShipmentDesk'))
import Stock from './pages/Stock'
const Track = lazy(() => import('./pages/Track'))
const Exercise = lazy(() => import('./pages/Exercise'))
const Planner = lazy(() => import('./pages/Planner'))
const Compare = lazy(() => import('./pages/Compare'))
const DemoPage = lazy(() => import('./pages/DemoPage'))
const Analytics = lazy(() => import('./pages/Analytics'))
const RiskIntelligence = lazy(() => import('./pages/RiskIntelligence'))
const Recommendations = lazy(() => import('./pages/Recommendations'))

export default function App() {
  return (
    <Suspense fallback={<div className="skeleton">Loading workspace…</div>}>
      <Routes>
        <Route path="/demo" element={<Exercise demo />} />
        <Route element={<DashboardLayout />}>
          <Route path="route-planner" element={<Planner />} />
          <Route path="compare" element={<Compare />} />
          <Route index element={<Dashboard />} />
          <Route path="map" element={<NetworkMap />} />
          <Route path="ports" element={<Ports />} />
          <Route path="routes" element={<RoutesPage />} />
          <Route path="shipments" element={<ShipmentDesk />} />
          <Route path="inventory" element={<Stock />} />
          <Route path="track/:shipmentId" element={<Track />} />
          <Route path="local/shipments" element={<DemoPage key="shipments" shipment />} />
          <Route path="local/inventory" element={<DemoPage key="inventory" />} />
          <Route path="command" element={<Intelligence key="command"/>}/><Route path="risk" element={<RiskIntelligence />} />
          <Route path="recommendations" element={<Recommendations />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="settings" element={<Settings />} />
          <Route
            path="*"
            element={
              <div className="empty">
                Page unavailable
                <Link className="btn" to="/">
                  Back to overview
                </Link>
              </div>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  )
}
