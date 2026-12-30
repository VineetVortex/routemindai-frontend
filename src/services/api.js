import { enrich } from '../utils/geometry'
import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

const checks = {
  health: (data) =>
    ['application', 'backend', 'database', 'status'].every((k) => typeof data?.[k] === 'string'),
  ports: (data) => Array.isArray(data) && data.every((p) => p?.portId != null && p.portCode && p.portName),
  routes: (data) =>
    Array.isArray(data) &&
    data.every(
      (r) => r?.routeId != null && r.sourceCode && r.destinationCode && typeof r.isActive === 'boolean',
    ),
}

export async function readResource(name, signal) {
  const { data } = await api.get('/' + name, { signal })
  if (!checks[name](data)) throw new Error('Unexpected response format')
  return name === 'routes' ? data.map(enrich) : data
}

export function requestError(error) {
  if (error.code === 'ECONNABORTED') return 'Request timed out'
  if (error.response) {
    const code = error.response.status
    return (
      {
        400: 'Invalid request. Review your inputs.',
        429: 'Rate limit exceeded. Wait before retrying.',
        503: 'Service temporarily unavailable.',
        401: 'Session expired. Sign in again.',
        403: 'Permission denied or security token expired. Refresh the page.',
        404: 'Endpoint unavailable. Backend integration pending.',
        409: 'Record changed. Refresh before retrying.',
        500: 'Server error. Check backend connectivity.',
        502: 'Provider or gateway unavailable.',
      }[code] || 'Service returned HTTP ' + code
    )
  }
  return axios.isAxiosError(error) ? 'Cannot reach the server' : error.message
}

export async function readOperations(name, suffix, signal) {
  return (await api.get('/' + name + suffix, { signal })).data
}
