import type { ChatEvent } from '../../shared/chat'

export type ChatLine = { from: 'learner' | 'claude'; text: string; question?: boolean }

export function withReplyText(lines: ChatLine[], text: string, replace = false): ChatLine[] {
  const last = lines.at(-1)
  if (last?.from !== 'claude' || last.question) {
    return text ? [...lines, { from: 'claude', text }] : lines
  }
  return [...lines.slice(0, -1), { from: 'claude', text: replace ? text : last.text + text }]
}

export function applyChatEvent(lines: ChatLine[], event: ChatEvent): ChatLine[] {
  if (event.type === 'text') return withReplyText(lines, event.text)
  if (event.type === 'question')
    return [...lines, { from: 'claude', text: event.text, question: true }]
  if (event.type === 'reply-end' && event.text) return withReplyText(lines, event.text, true)
  return lines
}
