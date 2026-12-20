import { describe, expect, it } from 'vitest'
import { quizMessage, readQuizResult } from './quiz'

const posted = {
  type: 'mnemosyne:quiz-result',
  quiz: 'Closures',
  score: 3,
  total: 4,
  missed: ['What does the counter return after two calls?']
}

describe('readQuizResult', () => {
  it('accepts a result posted by a lesson quiz', () => {
    expect(readQuizResult(posted)).toEqual(posted)
    expect(readQuizResult({ ...posted, missed: undefined })).toMatchObject({ missed: [] })
  })

  it('turns away anything else a page might post', () => {
    expect(readQuizResult('hello')).toBeUndefined()
    expect(readQuizResult({ ...posted, type: 'other' })).toBeUndefined()
    expect(readQuizResult({ ...posted, score: 5 })).toBeUndefined()
    expect(readQuizResult({ ...posted, total: 0 })).toBeUndefined()
    expect(readQuizResult({ ...posted, quiz: 'x'.repeat(201) })).toBeUndefined()
  })
})

describe('quizMessage', () => {
  it('tells Claude the score and every question missed', () => {
    expect(quizMessage(readQuizResult(posted)!, '0003-closures.html')).toBe(
      'Quiz result from 0003-closures.html, "Closures": 3 of 4 correct. Missed: What does the counter return after two calls?.'
    )
  })

  it('leaves out the missed list when everything was right', () => {
    expect(
      quizMessage({ ...readQuizResult(posted)!, score: 4, missed: [] }, '0003-closures.html')
    ).toBe('Quiz result from 0003-closures.html, "Closures": 4 of 4 correct.')
  })
})
