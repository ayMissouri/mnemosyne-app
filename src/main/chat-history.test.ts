import { expect, it } from 'vitest'
import { historyLines } from './chat-history'

const user = (content: unknown, parent: string | null = null) => ({
  type: 'user',
  message: { role: 'user', content },
  parent_tool_use_id: parent
})
const assistant = (content: unknown) => ({
  type: 'assistant',
  message: { role: 'assistant', content },
  parent_tool_use_id: null
})

it('rebuilds the chat from a saved conversation', () => {
  expect(
    historyLines([
      user('What is a closure?'),
      assistant([
        { type: 'text', text: 'Let me check your notes.' },
        { type: 'tool_use', id: 't1' }
      ]),
      user([{ type: 'tool_result', tool_use_id: 't1', content: 'notes' }]),
      assistant([{ type: 'text', text: 'A function plus the scope it was made in.' }]),
      user([{ type: 'text', text: 'Thanks' }]),
      { type: 'system', message: null, parent_tool_use_id: null }
    ])
  ).toEqual([
    { from: 'learner', text: 'What is a closure?' },
    {
      from: 'claude',
      text: 'Let me check your notes.\n\nA function plus the scope it was made in.'
    },
    { from: 'learner', text: 'Thanks' }
  ])
})

it('leaves out what subagents said', () => {
  expect(historyLines([user('inner work', 'tool-1')])).toEqual([])
})
