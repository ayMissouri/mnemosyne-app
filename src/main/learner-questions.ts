import type { ChatEvent } from '../shared/chat'

export type LearnerQuestions = ReturnType<typeof learnerQuestions>

export function learnerQuestions(send: (event: ChatEvent) => void) {
  const waiting = new Map<string, (answer: string | undefined) => void>()
  let asked = 0

  return {
    ask(text: string): Promise<string | undefined> {
      const id = `question-${++asked}`
      return new Promise((resolve) => {
        waiting.set(id, resolve)
        send({ type: 'question', id, text })
      })
    },
    answer(id: string, text: string): boolean {
      const resolve = waiting.get(id)
      if (!resolve) return false
      waiting.delete(id)
      resolve(text)
      return true
    },
    cancelAll(): void {
      for (const resolve of waiting.values()) resolve(undefined)
      waiting.clear()
    }
  }
}
