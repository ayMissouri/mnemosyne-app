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

  it('leaves the conversation alone on errors', () => {
    expect(applyChatEvent(asked, { type: 'error', message: 'Lost' })).toBe(asked)
  })
})
