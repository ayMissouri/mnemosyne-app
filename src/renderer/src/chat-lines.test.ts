import { describe, expect, it } from 'vitest'
import { applyChatEvent, type ChatLine } from './chat-lines'

const asked: ChatLine[] = [{ from: 'learner', text: 'What is a closure?' }]

describe('applyChatEvent', () => {
  it('starts a reply after the learner message and adds streamed text to it', () => {
    const started = applyChatEvent(asked, { type: 'text', text: 'A function' })
    const grown = applyChatEvent(started, { type: 'text', text: ' plus its scope.' })

    expect(grown).toEqual([...asked, { from: 'claude', text: 'A function plus its scope.' }])
  })

  it('settles the reply on its full text', () => {
    const partial = applyChatEvent(asked, { type: 'text', text: 'A func' })
    const ended = applyChatEvent(partial, { type: 'reply-end', text: 'A function.' })

    expect(ended).toEqual([...asked, { from: 'claude', text: 'A function.' }])
  })

  it('shows the full text when nothing was streamed', () => {
    expect(applyChatEvent(asked, { type: 'reply-end', text: 'Done.' })).toEqual([
      ...asked,
      { from: 'claude', text: 'Done.' }
    ])
  })

  it("shows Claude's question on its own line and keeps the answer's reply apart", () => {
    const streamed = applyChatEvent(asked, { type: 'text', text: 'Two quick questions.' })
    const question = applyChatEvent(streamed, {
      type: 'question',
      id: 'question-1',
      text: 'Which language?'
    })
    const answered: ChatLine[] = [...question, { from: 'learner', text: 'Go' }]
    const replied = applyChatEvent(answered, { type: 'text', text: 'Great.' })

    expect(replied).toEqual([
      ...asked,
      { from: 'claude', text: 'Two quick questions.' },
      { from: 'claude', text: 'Which language?', question: true },
      { from: 'learner', text: 'Go' },
      { from: 'claude', text: 'Great.' }
    ])
  })

  it('does not add reply text to a question', () => {
    const question = applyChatEvent(asked, { type: 'question', id: 'question-1', text: 'Ready?' })
    expect(applyChatEvent(question, { type: 'reply-end', text: 'Ready?' })).toHaveLength(3)
  })

  it('leaves the conversation alone on errors', () => {
    expect(applyChatEvent(asked, { type: 'error', problem: 'lost', message: 'Lost' })).toBe(asked)
  })
})
