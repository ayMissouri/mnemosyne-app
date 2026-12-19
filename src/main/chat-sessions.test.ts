import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { chatSessions } from './chat-sessions'

let directory: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mnemosyne-sessions-'))
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

it('keeps one conversation per repo across restarts', async () => {
  const file = join(directory, 'sessions.json')
  await chatSessions(file).save('/work/shop', 'session-1')
  await chatSessions(file).save('/work/blog', 'session-2')
  await chatSessions(file).save('/work/shop', 'session-3')

  const sessions = chatSessions(file)
  expect(await sessions.load('/work/shop')).toBe('session-3')
  expect(await sessions.load('/work/blog')).toBe('session-2')
  expect(await sessions.load('/work/other')).toBeUndefined()
})

it('forgets a conversation when the learner starts a new chat', async () => {
  const sessions = chatSessions(join(directory, 'sessions.json'))
  await sessions.save('/work/shop', 'session-1')

  await sessions.forget('/work/shop')

  expect(await sessions.load('/work/shop')).toBeUndefined()
})
