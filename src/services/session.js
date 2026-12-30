import { api } from './api'
export async function session() {
  try {
    const { data } = await api.get('/session')
    if (!data?.role) throw Error('Invalid session response.')
    if (['GUEST', 'LOCAL'].includes(data.role)) return data
    if (
      !['ADMIN', 'WAREHOUSE_MANAGER', 'LOGISTICS_MANAGER', 'CUSTOMER'].includes(data.role) ||
      !data.username?.trim() ||
      !data.csrf
    )
      throw Error('Account or session token missing.')
    return data
  } catch (e) {
    if (e.response?.status === 401) return { role: 'GUEST' }
    throw e
  }
}
export const login = (body) => api.post('/session', body, { headers: { 'X-RouteMind': 'login' } })
export function signOut(user) {
  const config = { headers: { 'X-CSRF-Token': user.csrf } }
  return api.delete('/session', config)
}
