import { expect, it } from 'vitest'
import type { ChatEvent } from '../shared/chat'
import { learnerQuestions } from './learner-questions'

it('puts the question in the chat and waits for the answer', async () => {
  const events: ChatEvent[] = []
  const questions = learnerQuestions((event) => events.push(event))

  const answer = questions.ask('What do you want to build?')
  expect(events).toEqual([
    { type: 'question', id: 'question-1', text: 'What do you want to build?' }
  ])

  expect(questions.answer('question-1', 'A payments service')).toBe(true)
  expect(await answer).toBe('A payments service')
})

it('takes each answer once and ignores unknown questions', () => {
  const questions = learnerQuestions(() => {})
  void questions.ask('First?')

  expect(questions.answer('question-1', 'yes')).toBe(true)
  expect(questions.answer('question-1', 'again')).toBe(false)
  expect(questions.answer('question-9', 'no')).toBe(false)
})

it('lets go of open questions when the conversation ends', async () => {
  const questions = learnerQuestions(() => {})
  const answer = questions.ask('Still there?')

  questions.cancelAll()

  expect(await answer).toBeUndefined()
})
