import type { ChatEvent } from '../../shared/chat'

type ChatErrorEvent = Extract<ChatEvent, { type: 'error' }>

export function resetPhrase(
  resetsAt: number,
  now: Date,
  locale?: string,
  timeZone?: string
): string {
  const reset = new Date(resetsAt)
  const day = (date: Date) => date.toLocaleDateString(locale, { timeZone })
  const time = reset.toLocaleTimeString(locale, { timeZone, hour: '2-digit', minute: '2-digit' })
  if (day(reset) === day(now)) return `It resets at ${time}.`
  const date = reset.toLocaleDateString(locale, {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short'
  })
  return `It resets on ${date} at ${time}.`
}

export function problemText(error: ChatErrorEvent, now = new Date()): string {
  if (error.problem !== 'usage-limit' || error.resetsAt === undefined) return error.message
  return `${error.message} ${resetPhrase(error.resetsAt, now)}`
}
