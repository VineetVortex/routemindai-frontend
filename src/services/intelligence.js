import { api } from './api'
import { results } from '../utils/aiContext'

export async function discover(signal) {
  const { data } = await api.get('/ai/models', { signal })
  if (data?.status !== 'SUCCESS' || !Array.isArray(data.models)) throw Error('Model discovery failed.')
  const models = data.models
    .map((m) => (typeof m === 'string' ? { id: m } : m))
    .filter((m) => typeof m?.id === 'string' && m.id.trim())
  if (!models.length) throw Error('No models are currently available.')
  return { models, provider: data.provider, at: Date.now() }
}

export async function analyze(payload, csrf, signal) {
  const start = performance.now()
  let response
  try {
    response = await api.post('/ai/analyze', payload, {
      signal,
      timeout: 180000,
      headers: { 'X-CSRF-Token': csrf },
    })
  } catch (error) {
    const upstream = error.response
    if (upstream?.status !== 502 || upstream.data?.status !== 'ERROR' || !upstream.data.agents?.length)
      throw error
    response = upstream
  }
  const result = results(response.data)
  return {
    ...result,
    totalResponseTimeMs: result.totalResponseTimeMs ?? Math.round(performance.now() - start),
  }
}
