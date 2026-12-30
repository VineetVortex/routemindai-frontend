import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter'
import 'leaflet/dist/leaflet.css'
import './index.css'
import './planning.css'
import ErrorBoundary from './components/common/ErrorBoundary'
import Access from './Access'
import App from './App'
import './industrial.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <Access><App /></Access>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
