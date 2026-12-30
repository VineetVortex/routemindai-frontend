import test from 'node:test'
import assert from 'node:assert/strict'
import { alternative, analysisError, pickModel } from '../src/utils/aiModels.js'
import { results } from '../src/utils/aiContext.js'

const first = { id: 'prime-intellect/intellect-4:free' }
const second = { id: 'openrouter/free' }
test('explicit selection wins and default exists in the catalog', () => {
  assert.equal(pickModel([first, second]), second)
  assert.equal(pickModel([first, second], first.id), first)
  assert.equal(pickModel([first]), first)
  assert.equal(pickModel([]), undefined)
})
test('rate limit survives normalization and offers a different free model', () => {
  const result = results({ status: 'ERROR', agents: [{ model: first.id, status: 'ERROR', errorCode: 'RATE_LIMITED' }] })
  const code = result.agents[0].errorCode
  assert.match(analysisError(code), /429/)
  assert.equal(alternative([first, second], first.id, code), second)
  assert.equal(alternative([first, { id: 'paid' }], first.id, code), undefined)
  assert.equal(alternative([first, second], first.id, 'INVALID_KEY'), undefined)
  assert.doesNotMatch(analysisError('private'), /private/)
})
