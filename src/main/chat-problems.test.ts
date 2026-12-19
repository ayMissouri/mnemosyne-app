import { describe, expect, it } from 'vitest'
import {
  chatError,
  problemFromAssistantError,
  problemFromText,
  problemFromThrown,
  toMilliseconds
} from './chat-problems'

describe('problemFromAssistantError', () => {
  it("sorts Claude Code's error codes into the problems a learner can act on", () => {
    expect(problemFromAssistantError('authentication_failed')).toBe('signed-out')
    expect(problemFromAssistantError('rate_limit')).toBe('usage-limit')
    expect(problemFromAssistantError('billing_error')).toBe('account')
    expect(problemFromAssistantError('overloaded')).toBe('busy')
    expect(problemFromAssistantError('invalid_request')).toBe('other')
  })
})

describe('problemFromText', () => {
  it('recognises the usual failure messages', () => {
    expect(problemFromText('Not logged in · Please run /login')).toBe('signed-out')
    expect(problemFromText('Claude AI usage limit reached|1766160000')).toBe('usage-limit')
    expect(problemFromText('API Error: 529 Overloaded')).toBe('busy')
    expect(problemFromText('Prompt is too long')).toBeUndefined()
  })
})

describe('problemFromThrown', () => {
  it('tells a dropped network apart from Claude Code going away', () => {
    expect(problemFromThrown(new Error('getaddrinfo ENOTFOUND api.anthropic.com'))).toBe('network')
    expect(problemFromThrown(new Error('Claude Code process exited with code 1'))).toBe('lost')
  })
})

describe('chatError', () => {
  it('gives each problem a next step', () => {
    expect(chatError('signed-out')).toEqual({
      type: 'error',
      problem: 'signed-out',
      message: "Claude Code isn't signed in any more. Sign in, then send your message again."
    })
  })

  it('keeps the reset time for a usage limit only', () => {
    expect(chatError('usage-limit', undefined, 1_766_160_000_000)).toMatchObject({
      resetsAt: 1_766_160_000_000
    })
    expect(chatError('busy', undefined, 1_766_160_000_000)).not.toHaveProperty('resetsAt')
  })

  it("passes on Claude Code's own words when nothing else fits", () => {
    expect(chatError('other', 'Prompt is too long')).toMatchObject({
      message: 'Prompt is too long'
    })
  })

  it('reads reset times given in seconds or milliseconds', () => {
    expect(toMilliseconds(1_766_160_000)).toBe(1_766_160_000_000)
    expect(toMilliseconds(1_766_160_000_000)).toBe(1_766_160_000_000)
  })
})
