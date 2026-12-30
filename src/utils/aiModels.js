export const freeRouter = 'openrouter/free'

export function pickModel(models, selected) {
  return models.find((m) => m.id === selected) || models.find((m) => m.id === freeRouter) || models[0]
}

export function alternative(models, current, code) {
  if (!['RATE_LIMITED', 'TIMEOUT', 'EMPTY_RESPONSE', 'UNAVAILABLE'].includes(code)) return
  return pickModel(models.filter((m) => m.id !== current && (m.id === freeRouter || m.id.endsWith(':free')) &&
    !m.id.includes('toolcall') && (!m.architecture?.output_modalities || m.architecture.output_modalities.includes('text'))))
}

const messages = new Map([
  ['RATE_LIMITED', 'OpenRouter rate limit reached (429). Wait before retrying. Free models may share a daily limit.'],
  ['INVALID_KEY', 'OpenRouter rejected the API key. Check the backend configuration.'],
  ['QUOTA', 'OpenRouter reported insufficient credits. Check the account limits.'],
  ['PROVIDER_DENIED', 'OpenRouter denied this request. Review model access and privacy settings.'],
  ['REQUEST_REJECTED', 'The provider rejected the request. Shorten the brief or select one shipment.'],
  ['TIMEOUT', 'The provider timed out. Try again later.'],
  ['EMPTY_RESPONSE', 'The model returned no text. Try a shorter prompt or another free model.'],
  ['INTERRUPTED', 'The server interrupted this analysis.'],
])
export function analysisError(code) {
  return messages.get(code) || 'No answer was returned. Try another free model or retry later.'
}
