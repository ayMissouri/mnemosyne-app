import { expect, it } from 'vitest'
import { usageText } from './usage-text'

it('rounds token counts and the cost for the chat header', () => {
  expect(usageText({ inputTokens: 10_000, outputTokens: 450, costUsd: 0.031 })).toBe(
    '10k tokens in · 450 out · about $0.03 at API prices'
  )
  expect(usageText({ inputTokens: 1250, outputTokens: 2_400_000, costUsd: 12.5 })).toBe(
    '1.3k tokens in · 2.4M out · about $12.50 at API prices'
  )
  expect(usageText({ inputTokens: 80, outputTokens: 5, costUsd: 0.0004 })).toBe(
    '80 tokens in · 5 out · under $0.01 at API prices'
  )
})
