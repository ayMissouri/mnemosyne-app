import type { SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { describe, expect, it } from 'vitest'
import type { ChatEvent } from '../shared/chat'
import { chatEvents, chatOptions, createChat, type QueryFunction } from './chat'
import { claudeExecutable } from './claude'

function delta(text: string, parent: string | null = null): SDKMessage {
  return {
    type: 'stream_event',
    parent_tool_use_id: parent,
    event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }
  } as SDKMessage
}

function result(text: string, isError = false): SDKMessage {
  return { type: 'result', subtype: 'success', is_error: isError, result: text } as SDKMessage
}

function learnerText(message: SDKUserMessage): unknown {
  return message.message.content
}

const setup = {
  dataDirectory: '/data',
  plugin: '/app/plugin',
  profile: '/home/me/.mnemosyne/PROFILE.md',
  commands: () => ({
    isApproved: async () => false,
    approve: async () => {},
    ask: async () => 'no' as const
  }),
  screens: { showTrack: async () => 'shown' as const },
  sessions: memorySessions()
}

function memorySessions(saved: Record<string, string> = {}) {
  return {
    saved,
    load: async (repo: string) => saved[repo],
    save: async (repo: string, sessionId: string) => void (saved[repo] = sessionId),
    forget: async (repo: string) => void delete saved[repo]
  }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('chatEvents', () => {
  it('turns streamed text into reply text', () => {
    expect(chatEvents(delta('Hel'))).toEqual([{ type: 'text', text: 'Hel' }])
  })

  it('ignores text from subagents and other messages', () => {
    expect(chatEvents(delta('inner', 'tool-1'))).toEqual([])
    expect(chatEvents({ type: 'system', subtype: 'init' } as SDKMessage)).toEqual([])
  })

  it('ends the reply with its full text', () => {
    expect(chatEvents(result('Hello'))).toEqual([{ type: 'reply-end', text: 'Hello' }])
  })

  it('reports failed replies', () => {
    expect(chatEvents(result('Usage limit reached', true))).toEqual([
      { type: 'error', message: 'Usage limit reached' }
    ])
    expect(chatEvents({ type: 'result', subtype: 'error_max_turns' } as SDKMessage)).toEqual([
      { type: 'error', message: 'Claude stopped before finishing that reply.' }
    ])
  })
})

describe('chatOptions', () => {
  it('loads the pinned Mnemosyne skill into the bundled Claude Code', () => {
    expect(chatOptions(setup, undefined, new AbortController())).toMatchObject({
      pathToClaudeCodeExecutable: claudeExecutable(),
      cwd: '/data',
      plugins: [{ type: 'local', path: '/app/plugin', skipMcpDiscovery: true }],
      skills: ['mnemosyne:mnemosyne'],
      tools: ['Skill', 'Read', 'Grep', 'Glob', 'Write', 'Edit', 'Bash'],
      additionalDirectories: ['/app/plugin', '/home/me/.mnemosyne'],
      systemPrompt: { type: 'preset', preset: 'claude_code' },
      settingSources: [],
      persistSession: false,
      includePartialMessages: true
    })
  })

  it("works in the track's repo, guards every tool call and serves the app tools", () => {
    const options = chatOptions(setup, '/work/shop', new AbortController())

    expect(options.cwd).toBe('/work/shop')
    expect(options.canUseTool).toBeTypeOf('function')
    expect(options.hooks?.PreToolUse).toHaveLength(1)
    expect(options.mcpServers?.['mnemosyne']).toMatchObject({ type: 'sdk' })
  })

  it("adds the app notes to Claude Code's own system prompt", () => {
    const { systemPrompt } = chatOptions(setup, undefined, new AbortController())

    expect(systemPrompt).toMatchObject({
      append: expect.stringContaining('You are running inside Mnemosyne, a desktop app')
    })
    expect(systemPrompt).toMatchObject({
      append: expect.stringContaining(
        'The learner profile on this computer is `/home/me/.mnemosyne/PROFILE.md`.'
      )
    })
  })
})

describe('createChat', () => {
  function echoQuery(starts: { count: number }): QueryFunction {
    return async function* ({ prompt }) {
      starts.count++
      for await (const message of prompt) {
        const text = String(learnerText(message))
        yield delta(text.toUpperCase())
        yield result(text.toUpperCase())
      }
    }
  }

  it('keeps one conversation going across messages', async () => {
    const events: ChatEvent[] = []
    const starts = { count: 0 }
    const chat = createChat((event) => events.push(event), setup, echoQuery(starts))

    chat.say('hi')
    await settle()
    chat.say('again')
    await settle()

    expect(starts.count).toBe(1)
    expect(events).toEqual([
      { type: 'text', text: 'HI' },
      { type: 'reply-end', text: 'HI' },
      { type: 'text', text: 'AGAIN' },
      { type: 'reply-end', text: 'AGAIN' }
    ])
    chat.reset()
  })

  it('starts a new conversation after a reset', async () => {
    const starts = { count: 0 }
    const chat = createChat(() => {}, setup, echoQuery(starts))

    chat.say('one')
    await settle()
    chat.reset()
    chat.say('two')
    await settle()

    expect(starts.count).toBe(2)
    chat.reset()
  })

  it('starts a new conversation when the learner moves to another repo', async () => {
    const starts = { count: 0 }
    const chat = createChat(() => {}, setup, echoQuery(starts))

    chat.say('one', '/work/shop')
    await settle()
    chat.say('two', '/work/shop')
    await settle()
    chat.say('three', '/work/blog')
    await settle()

    expect(starts.count).toBe(2)
    chat.reset()
  })

  it('reports a lost connection and starts again on the next message', async () => {
    const events: ChatEvent[] = []
    let starts = 0
    const failing: QueryFunction = async function* ({ prompt }) {
      starts++
      for await (const message of prompt) {
        if (starts === 1) throw new Error('crashed')
        yield result(String(learnerText(message)))
      }
    }
    const chat = createChat((event) => events.push(event), setup, failing)

    chat.say('first')
    await settle()
    chat.say('second')
    await settle()

    expect(events).toEqual([
      {
        type: 'error',
        message: 'Lost the connection to Claude Code. Send your message again.'
      },
      { type: 'reply-end', text: 'second' }
    ])
    chat.reset()
  })

  it('keeps the reason a reply failed when Claude Code then stops', async () => {
    const events: ChatEvent[] = []
    const refused: QueryFunction = async function* ({ prompt }) {
      for await (const message of prompt) {
        yield result(`Not logged in (${String(learnerText(message))})`, true)
        throw new Error('Claude Code returned an error result')
      }
    }
    const chat = createChat((event) => events.push(event), setup, refused)

    chat.say('hi')
    await settle()

    expect(events).toEqual([{ type: 'error', message: 'Not logged in (hi)' }])
    chat.reset()
  })

  it('turns down answers to questions nobody asked', () => {
    const chat = createChat(() => {}, setup, echoQuery({ count: 0 }))
    expect(chat.answer('question-1', 'hello')).toBe(false)
  })

  it('says nothing when a reset stops a conversation', async () => {
    const events: ChatEvent[] = []
    const stuck: QueryFunction = async function* ({ options }) {
      yield* []
      await new Promise((_resolve, reject) =>
        options?.abortController?.signal.addEventListener('abort', () =>
          reject(new Error('aborted'))
        )
      )
    }
    const chat = createChat((event) => events.push(event), setup, stuck)

    chat.say('hello')
    await settle()
    chat.reset()
    await settle()

    expect(events).toEqual([])
  })

  describe('across restarts', () => {
    const init = (sessionId: string) =>
      ({ type: 'system', subtype: 'init', session_id: sessionId }) as SDKMessage

    it('resumes the conversation saved for the repo and keeps the new id', async () => {
      const sessions = memorySessions({ '/work/shop': 'session-1' })
      let resumed: string | undefined
      const resuming: QueryFunction = async function* ({ prompt, options }) {
        resumed = options?.resume
        for await (const message of prompt) {
          void message
          yield init('session-2')
          yield result('Welcome back')
        }
      }
      const chat = createChat(() => {}, { ...setup, sessions }, resuming)

      chat.say('hi', '/work/shop')
      await settle()

      expect(resumed).toBe('session-1')
      expect(sessions.saved).toEqual({ '/work/shop': 'session-2' })
      chat.close()
    })

    it('keeps nothing for a chat outside a repo', async () => {
      const sessions = memorySessions()
      let persisted: boolean | undefined
      const home: QueryFunction = async function* ({ prompt, options }) {
        persisted = options?.persistSession
        for await (const message of prompt) {
          void message
          yield init('session-1')
        }
      }
      const chat = createChat(() => {}, { ...setup, sessions }, home)

      chat.say('hi')
      await settle()

      expect(persisted).toBe(false)
      expect(sessions.saved).toEqual({})
      chat.close()
    })

    it('forgets the conversation on New chat', async () => {
      const sessions = memorySessions({ '/work/shop': 'session-1' })
      const chat = createChat(() => {}, { ...setup, sessions }, echoQuery({ count: 0 }))

      await chat.reset('/work/shop')

      expect(sessions.saved).toEqual({})
    })

    it('starts fresh next time when a saved conversation cannot be resumed', async () => {
      const sessions = memorySessions({ '/work/shop': 'gone' })
      const missing: QueryFunction = async function* () {
        yield* []
        throw new Error('No conversation found with session ID: gone')
      }
      const chat = createChat(() => {}, { ...setup, sessions }, missing)

      chat.say('hi', '/work/shop')
      await settle()

      expect(sessions.saved).toEqual({})
    })

    it('rebuilds the chat from the saved conversation', async () => {
      const sessions = memorySessions({ '/work/shop': 'session-1' })
      const chat = createChat(
        () => {},
        { ...setup, sessions },
        echoQuery({ count: 0 }),
        async () => [
          {
            type: 'user',
            uuid: 'u1',
            session_id: 'session-1',
            message: { role: 'user', content: 'hi' },
            parent_tool_use_id: null,
            parent_agent_id: null
          }
        ]
      )

      expect(await chat.history('/work/shop')).toEqual([{ from: 'learner', text: 'hi' }])
      expect(await chat.history('/work/blog')).toEqual([])
    })
  })

  it('stops a reply without ending the conversation', async () => {
    const events: ChatEvent[] = []
    let interrupted = false
    const stoppable: QueryFunction = async function* ({ prompt }) {
      for await (const message of prompt) {
        void message
        yield delta('Long answ')
        while (!interrupted) await settle()
        yield { type: 'result', subtype: 'error_during_execution' } as SDKMessage
      }
    }
    const withInterrupt: QueryFunction = (params) =>
      Object.assign(stoppable(params), {
        interrupt: async () => {
          interrupted = true
        }
      })
    const chat = createChat((event) => events.push(event), setup, withInterrupt)

    chat.say('explain everything')
    await settle()
    await chat.stop()
    await settle()
    await settle()

    expect(events).toEqual([
      { type: 'text', text: 'Long answ' },
      { type: 'reply-end', text: '' }
    ])
    chat.close()
  })
})
