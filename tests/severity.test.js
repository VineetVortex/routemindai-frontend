import test from 'node:test'
import assert from 'node:assert/strict'
import { severity } from '../src/utils/severity.js'
test('Missing, invalid and out-of-range risk scores stay unavailable', () => {
  for (const riskScore of [undefined, null, '', false, '80', NaN, -1, 101, Infinity])
    assert.equal(severity({ riskScore }), 'Unavailable')
})
test('Risk categories include both endpoints and use the documented thresholds', () => {
  for (const [riskScore, expected] of [
    [0, 'Low'],
    [39.99, 'Low'],
    [40, 'Medium'],
    [69, 'Medium'],
    [70, 'High'],
    [100, 'High'],
  ])
    assert.equal(severity({ riskScore }), expected)
})
