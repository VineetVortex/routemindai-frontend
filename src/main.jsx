import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import 'leaflet/dist/leaflet.css'
import './index.css'
import './planning.css'
import ErrorBoundary from './components/common/ErrorBoundary'
import AppProvider from './context/AppProvider'
import App from './App'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AppProvider><App /></AppProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
