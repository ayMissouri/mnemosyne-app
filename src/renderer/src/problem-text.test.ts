import { describe, expect, it } from 'vitest'
import { problemText, resetPhrase } from './problem-text'

const now = new Date('2026-12-19T14:00:00Z')

describe('resetPhrase', () => {
  it('gives only the time for a reset later today', () => {
    expect(resetPhrase(Date.parse('2026-12-19T18:30:00Z'), now, 'en-GB', 'UTC')).toBe(
      'It resets at 18:30.'
    )
  })

  it('names the day for a later reset', () => {
    expect(resetPhrase(Date.parse('2026-12-21T09:05:00Z'), now, 'en-GB', 'UTC')).toBe(
      'It resets on Mon 21 Dec at 09:05.'
    )
  })
})

describe('problemText', () => {
  it('adds the reset time to a usage limit', () => {
    const text = problemText(
      { type: 'error', problem: 'usage-limit', message: 'Limit reached.', resetsAt: now.getTime() },
      now
    )
    expect(text).toMatch(/^Limit reached\. It resets at /)
  })

  it('leaves other problems as they are', () => {
    expect(problemText({ type: 'error', problem: 'busy', message: 'Busy.' }, now)).toBe('Busy.')
  })
})
