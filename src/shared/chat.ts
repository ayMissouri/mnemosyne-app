export type HistoryLine = { from: 'learner' | 'claude'; text: string }

export interface SessionUsage {
  inputTokens: number
  outputTokens: number
  costUsd: number
}

export interface ChatHistory {
  lines: HistoryLine[]
  usage?: SessionUsage
  busy?: boolean
}

export type SendResult = { sent: true } | { sent: false; busyIn?: string }

export type ChatProblem =
  'signed-out' | 'usage-limit' | 'account' | 'busy' | 'network' | 'lost' | 'stopped' | 'other'

export type ChatEvent =
  | { type: 'text'; text: string }
  | { type: 'reply-end'; text: string }
  | { type: 'error'; problem: ChatProblem; message: string; resetsAt?: number }
  | { type: 'question'; id: string; text: string }
  | { type: 'usage'; usage: SessionUsage }
  | { type: 'busy'; busy: boolean }
