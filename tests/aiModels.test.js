import test from 'node:test'
import assert from 'node:assert/strict'
import { analysisError, pickModel } from '../src/utils/aiModels.js'
import { results } from '../src/utils/aiContext.js'

const first = { id: 'prime-intellect/intellect-4:free' }
const second = { id: 'openrouter/free' }
test('explicit selection wins and default exists in the catalog', () => {
  assert.equal(pickModel([first, second]), second)
  assert.equal(pickModel([first, second], first.id), first)
  assert.equal(pickModel([first]), first)
  assert.equal(pickModel([]), undefined)
})
test('automatic switching keeps the successful model and attempt order', () => {
  const attemptedModels = [first.id, second.id]
  const result = results({ status: 'SUCCESS', agents: [
    { model: second.id, status: 'SUCCESS', attemptedModels, analysis: 'Review the delay.' },
  ] })
  assert.deepEqual(result.agents[0].attemptedModels, attemptedModels)
  assert.equal(result.agents[0].model, second.id)
  assert.equal(result.successfulAgents, 1)
})
test('provider errors stay distinct and private', () => {
  for (const [errorCode, pattern] of [['RATE_LIMITED', /429/], ['MODEL_NOT_FOUND', /404/]]) {
    const result = results({ status: 'ERROR', agents: [{ model: first.id, status: 'ERROR', errorCode }] })
    assert.match(analysisError(result.agents[0].errorCode), pattern)
    assert.deepEqual(result.agents[0].attemptedModels, [first.id])
  }
  assert.doesNotMatch(analysisError('private'), /private/)
})
