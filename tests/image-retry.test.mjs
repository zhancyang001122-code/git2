import assert from 'node:assert/strict'
import test from 'node:test'

import { nextGeminiAttempt, retryableGeminiError } from '../supabase/functions/_shared/image-retry.js'

test('只有明确标记的供应商 429 和 5xx 可以重试一次', () => {
  assert.equal(retryableGeminiError({ status: 429, retryable: true, message: 'rate limited' }), true)
  assert.equal(retryableGeminiError({ status: 502, retryable: true, message: 'upstream unavailable' }), true)
  assert.equal(nextGeminiAttempt(1, { status: 502, retryable: true, message: 'upstream unavailable' }), 2)
  assert.equal(nextGeminiAttempt(2, { status: 502, retryable: true, message: 'upstream unavailable' }), null)
  assert.equal(nextGeminiAttempt(1, { status: 502, message: 'storage unavailable' }), null)
})

test('明确的供应商瞬态文本可重试，但本地信号超时不重试', () => {
  assert.equal(nextGeminiAttempt(1, { retryable: true, message: 'service timeout, please try again later' }), 2)
  assert.equal(nextGeminiAttempt(1, new Error('Signal timed out.')), null)
})
