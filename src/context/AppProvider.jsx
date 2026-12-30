import {useOperations} from './operations'
import { useCallback, useEffect, useRef, useState } from 'react'
import { readResource, requestError } from '../services/api'
import { AppContext } from './useApp'

const defaults = { theme: 'dark', collapsed: true, profile: 'Operator' }
function preferences() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('routemind.preferences')) }
  } catch {
    return defaults
  }
}

const resources = ['health', 'ports', 'routes']
const initial = Object.fromEntries(resources.map(name => [name, { loading: true }]))

export default function AppProvider({ children, user, logout }) {
  const [prefs, setPrefs] = useState(preferences)
  const [storageError, setStorageError] = useState(false)
  const [requests, setRequests] = useState(initial)
  const [history, setHistory] = useState([])

  const [impact,setImpact]=useState(null)
  const [scenario, setScenario] = useState(null)
  const current = useRef(null)
  const [refreshed, setRefreshed] = useState(null)
  const refresh = useCallback(async () => {
    current.current?.abort()
    const controller = new AbortController()
    current.current = controller
    const { signal } = controller
    setRequests(old => Object.fromEntries(resources.map(k => [k, { ...old[k], loading: true }])))
    const results = await Promise.all(resources.map(async name => {
      let result
      try {
        const data = await readResource(name, signal)
        result = { data, updated: new Date() }
      } catch (error) {
        const status=error.response?.data
        result = { error: requestError(error), data: name==='health'&&status?.database==='DISCONNECTED'?status:undefined }
      }
      if (!signal.aborted) setRequests(prev => ({ ...prev, [name]: result }))
      return !result.error
    }))
    if (!signal.aborted && results.every(Boolean)) setRefreshed(new Date())
  }, [])

  useEffect(() => {
    const timer = setTimeout(refresh, 0)
    return () => {
      clearTimeout(timer)
      current.current?.abort()
    }
  }, [refresh])

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme
  }, [prefs.theme])

  function update(patch) {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    try {
      localStorage.setItem('routemind.preferences', JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  const ops=useOperations(user,logout)
  const [ai,setAi]=useState({})
  const value = {ops,ai,setAi,
    impact,setImpact,prefs, update, storageError, history, setHistory,
    requests, refresh, refreshed, scenario, setScenario,
    loading: resources.some(key => requests[key].loading),
    health: requests.health.data, ports: requests.ports.data || [], routes: requests.routes.data || [],
  }
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
