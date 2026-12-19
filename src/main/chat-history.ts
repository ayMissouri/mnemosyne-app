import type { HistoryLine } from '../shared/chat'

type Block = { type?: unknown; text?: unknown }
type StoredMessage = { type: string; message: unknown; parent_tool_use_id: string | null }

function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return (content as Block[])
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('')
}

export function historyLines(messages: StoredMessage[]): HistoryLine[] {
  const lines: HistoryLine[] = []
  for (const stored of messages) {
    if (stored.parent_tool_use_id !== null) continue
    if (stored.type !== 'user' && stored.type !== 'assistant') continue

    const text = textOf((stored.message as { content?: unknown } | null)?.content).trim()
    if (!text) continue

    const from = stored.type === 'user' ? 'learner' : 'claude'
    const last = lines.at(-1)
    if (last?.from === from && from === 'claude') last.text = `${last.text}\n\n${text}`
    else lines.push({ from, text })
  }
  return lines
}
