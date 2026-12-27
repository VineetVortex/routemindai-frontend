import {enrich} from '../utils/geometry'
import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
  headers: { Accept: 'application/json' },
})

const checks = {
  health: data => ['application', 'backend', 'database', 'status'].every(k => typeof data?.[k] === 'string'),
  ports: data => Array.isArray(data) && data.every(p => p?.portId != null && p.portCode && p.portName),
  routes: data => Array.isArray(data) && data.every(r => r?.routeId != null && r.sourceCode && r.destinationCode && typeof r.isActive === 'boolean'),
}

export async function readResource(name, signal) {
  const { data } = await api.get('/' + name, { signal })
  if (!checks[name](data)) throw new Error('Unexpected response format')
  return name==='routes'?data.map(enrich):data
}

export function requestError(error) {
  if (error.code === 'ECONNABORTED') return 'Request timed out'
  if (error.response) return 'Service returned HTTP ' + error.response.status
  return axios.isAxiosError(error) ? 'Cannot reach the server' : error.message
}
