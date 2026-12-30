export const freeRouter = 'openrouter/free'

export function pickModel(models, selected) {
  return models.find((m) => m.id === selected) || models.find((m) => m.id === freeRouter) || models[0]
}

const messages = new Map([
  ['MODEL_NOT_FOUND', 'OpenRouter found no available endpoint (404). Refresh models or try again later.'],
  ['RATE_LIMITED', 'OpenRouter rate limit reached (429). Wait before retrying. Free models may share a daily limit.'],
  ['INVALID_KEY', 'OpenRouter rejected the API key. Check the backend configuration.'],
  ['QUOTA', 'OpenRouter quota exhausted. Check daily limits and credit availability.'],
  ['PROVIDER_DENIED', 'OpenRouter denied this request. Review model access and privacy settings.'],
  ['REQUEST_REJECTED', 'The provider rejected the request. Shorten the brief or select one shipment.'],
  ['TIMEOUT', 'The provider timed out. Try again later.'],
  ['EMPTY_RESPONSE', 'The model returned no text. Try a shorter prompt or another free model.'],
  ['INTERRUPTED', 'The server interrupted this analysis.'],
])
export function analysisError(code) {
  return messages.get(code) || 'No answer was returned. Try another free model or retry later.'
}
