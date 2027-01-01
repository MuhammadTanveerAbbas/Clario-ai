import test from 'node:test'
import assert from 'node:assert/strict'
import { getPlanLimits, normalizeTier } from '../src/config/plans.ts'

test('unknown or missing plans fall back to free', () => {
  assert.equal(normalizeTier(undefined), 'free')
  assert.equal(normalizeTier(null), 'free')
  assert.equal(normalizeTier('enterprise'), 'free')
  assert.equal(normalizeTier('pro'), 'pro')
})

test('free plan allows 3 remix formats and 1 brand voice', () => {
  const limits = getPlanLimits('free')
  assert.equal(limits.remixFormats, 3)
  assert.equal(limits.brandVoices, 1)
  assert.equal(limits.requests, 100)
})

test('pro plan allows all 10 remix formats and 3 brand voices', () => {
  const limits = getPlanLimits('pro')
  assert.equal(limits.remixFormats, 10)
  assert.equal(limits.brandVoices, 3)
  assert.equal(limits.requests, 1000)
})
