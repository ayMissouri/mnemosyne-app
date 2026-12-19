import type { SessionUsage } from '../../shared/chat'

function tokens(count: number): string {
  if (count < 1000) return String(count)
  if (count < 1_000_000) return `${(count / 1000).toFixed(count < 10_000 ? 1 : 0)}k`
  return `${(count / 1_000_000).toFixed(1)}M`
}

export function usageText({ inputTokens, outputTokens, costUsd }: SessionUsage): string {
  const cost = costUsd < 0.01 ? 'under $0.01' : `about $${costUsd.toFixed(2)}`
  return `${tokens(inputTokens)} tokens in · ${tokens(outputTokens)} out · ${cost} at API prices`
}
