import type { SDKAssistantMessageError } from '@anthropic-ai/claude-agent-sdk'
import type { ChatEvent, ChatProblem } from '../shared/chat'

const messages: Record<ChatProblem, string> = {
  'signed-out': "Claude Code isn't signed in any more. Sign in, then send your message again.",
  'usage-limit':
    "You've reached your Claude usage limit. Your conversation is saved, so send your message again once it resets.",
  account:
    "Claude can't be used with your account right now. Check your account at claude.ai, then try again.",
  busy: 'Claude is busy or having problems right now. Wait a minute, then send your message again.',
  network:
    "Mnemosyne couldn't reach Claude. Check your internet connection, then send your message again.",
  lost: 'Lost the connection to Claude Code. Send your message again.',
  stopped: 'Claude stopped before finishing that reply.',
  other: 'Claude stopped before finishing that reply.'
}

export function problemFromAssistantError(error: SDKAssistantMessageError): ChatProblem {
  switch (error) {
    case 'authentication_failed':
    case 'oauth_org_not_allowed':
      return 'signed-out'
    case 'rate_limit':
      return 'usage-limit'
    case 'billing_error':
    case 'account_on_hold':
    case 'verification_required':
      return 'account'
    case 'overloaded':
    case 'server_error':
      return 'busy'
    default:
      return 'other'
  }
}

export function problemFromText(text: string): ChatProblem | undefined {
  if (/not logged in|\/login|invalid api key|oauth token has expired/i.test(text))
    return 'signed-out'
  if (/usage limit|rate limit|limit reached/i.test(text)) return 'usage-limit'
  if (/overloaded/i.test(text)) return 'busy'
  return undefined
}

export function problemFromThrown(error: unknown): ChatProblem {
  const text = error instanceof Error ? error.message : String(error)
  return /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|network/i.test(text)
    ? 'network'
    : 'lost'
}

export function toMilliseconds(time: number): number {
  return time < 1e12 ? time * 1000 : time
}

export function chatError(problem: ChatProblem, detail?: string, resetsAt?: number): ChatEvent {
  const message = problem === 'other' && detail ? detail : messages[problem]
  return {
    type: 'error',
    problem,
    message,
    ...(problem === 'usage-limit' && resetsAt !== undefined && { resetsAt })
  }
}
