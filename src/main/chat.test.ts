import type { SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { describe, expect, it } from 'vitest'
import type { ChatEvent, SessionUsage } from '../shared/chat'
import {
  chatEvents,
  chatOptions,
  createChat,
  noteProblem,
  sessionUsage,
  type QueryFunction
} from './chat'
import { chatError } from './chat-problems'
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
  const usage: Record<string, SessionUsage> = {}
  return {
    saved,
    usage,
    load: async (repo: string) => saved[repo],
    loadUsage: async (repo: string) => usage[repo],
    save: async (repo: string, sessionId: string) => void (saved[repo] = sessionId),
    saveUsage: async (repo: string, total: SessionUsage) => void (usage[repo] = total),
    forget: async (repo: string) => void delete saved[repo]
  }
}

function collect(events: ChatEvent[]) {
  return (event: ChatEvent) => {
    if (event.type !== 'busy') events.push(event)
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
    expect(chatEvents(result('Claude AI usage limit reached', true))).toEqual([
      chatError('usage-limit', 'Claude AI usage limit reached')
    ])
    expect(chatEvents(result('Prompt is too long', true))).toEqual([
      chatError('other', 'Prompt is too long')
    ])
    expect(chatEvents({ type: 'result', subtype: 'error_max_turns' } as SDKMessage)).toEqual([
      chatError('stopped')
    ])
  })

  it('uses what Claude Code said earlier in the turn to explain a failure', () => {
    const seen = {}
    noteProblem({ type: 'assistant', error: 'authentication_failed' } as SDKMessage, seen)
    expect(chatEvents(result('API Error: 401', true), seen)).toEqual([chatError('signed-out')])

    const limited = {}
    noteProblem(
      {
        type: 'rate_limit_event',
        rate_limit_info: { status: 'rejected', resetsAt: 1_766_160_000 }
      } as SDKMessage,
      limited
    )
    expect(chatEvents(result('Request failed', true), limited)).toEqual([
      chatError('usage-limit', undefined, 1_766_160_000_000)
    ])
  })
})

describe('sessionUsage', () => {
  const finished = (usage: Record<string, number>, cost: number) =>
    ({
      type: 'result',
      subtype: 'success',
      total_cost_usd: cost,
      usage: {
        input_tokens: 0,
        output_tokens: 0,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
        ...usage
      }
    }) as SDKMessage

  it("reads the conversation's running total, counting cached input as input", () => {
    const message = finished(
      {
        input_tokens: 200,
        cache_read_input_tokens: 9000,
        cache_creation_input_tokens: 800,
        output_tokens: 450
      },
      0.031
    )
    expect(sessionUsage(message)).toEqual({
      inputTokens: 10_000,
      outputTokens: 450,
      costUsd: 0.031
    })
  })

  it('ignores results with nothing counted and other messages', () => {
    expect(sessionUsage(finished({}, 0))).toBeUndefined()
    expect(sessionUsage({ type: 'system', subtype: 'init' } as SDKMessage)).toBeUndefined()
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
    const chat = createChat(collect(events), setup, echoQuery(starts))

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
    const chat = createChat(collect(events), setup, failing)

    chat.say('first')
    await settle()
    chat.say('second')
    await settle()

    expect(events).toEqual([chatError('lost'), { type: 'reply-end', text: 'second' }])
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
    const chat = createChat(collect(events), setup, refused)

    chat.say('hi')
    await settle()

    expect(events).toEqual([chatError('signed-out')])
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
    const chat = createChat(collect(events), setup, stuck)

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

      expect(await chat.history('/work/shop')).toEqual({
        lines: [{ from: 'learner', text: 'hi' }]
      })
      expect(await chat.history('/work/blog')).toEqual({ lines: [] })
    })
  })

  it("reports and saves the conversation's running usage after each reply", async () => {
    const events: ChatEvent[] = []
    const sessions = memorySessions({ '/work/shop': 'session-1' })
    const counted: QueryFunction = async function* ({ prompt }) {
      for await (const message of prompt) {
        void message
        yield {
          type: 'result',
          subtype: 'success',
          is_error: false,
          result: 'Done',
          total_cost_usd: 0.02,
          usage: {
            input_tokens: 1000,
            output_tokens: 200,
            cache_read_input_tokens: 0,
            cache_creation_input_tokens: 0
          }
        } as SDKMessage
      }
    }
    const chat = createChat(collect(events), { ...setup, sessions }, counted)

    chat.say('hi', '/work/shop')
    await settle()

    const usage = { inputTokens: 1000, outputTokens: 200, costUsd: 0.02 }
    expect(events).toEqual([
      { type: 'usage', usage },
      { type: 'reply-end', text: 'Done' }
    ])
    expect(sessions.usage).toEqual({ '/work/shop': usage })
    chat.close()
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
    const chat = createChat(collect(events), setup, withInterrupt)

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

  describe('one session at a time', () => {
    function slowQuery(release: { done: boolean }): QueryFunction {
      return async function* ({ prompt }) {
        for await (const message of prompt) {
          void message
          while (!release.done) await settle()
          yield result('Done')
        }
      }
    }

    it('turns down a message in another repo while Claude is still replying', async () => {
      const release = { done: false }
      const chat = createChat(() => {}, setup, slowQuery(release))

      expect(chat.say('first', '/work/shop')).toEqual({ sent: true })
      expect(chat.say('second', '/work/blog')).toEqual({ sent: false, busyIn: '/work/shop' })

      release.done = true
      await settle()
      await settle()
      expect(chat.say('second', '/work/blog')).toEqual({ sent: true })
      chat.close()
    })

    it('tags every event with its repo and says when Claude is busy', async () => {
      const sent: [ChatEvent, string | undefined][] = []
      const chat = createChat(
        (event, repo) => sent.push([event, repo]),
        setup,
        echoQuery({ count: 0 })
      )

      chat.say('hi', '/work/shop')
      await settle()

      expect(sent).toEqual([
        [{ type: 'busy', busy: true }, '/work/shop'],
        [{ type: 'text', text: 'HI' }, '/work/shop'],
        [{ type: 'reply-end', text: 'HI' }, '/work/shop'],
        [{ type: 'busy', busy: false }, '/work/shop']
      ])
      chat.close()
    })

    it('lets go of Claude Code once the conversation has been quiet for a while', async () => {
      const starts = { count: 0 }
      const chat = createChat(() => {}, setup, echoQuery(starts), undefined, 5)

      chat.say('hi', '/work/shop')
      await settle()
      await new Promise((resolve) => setTimeout(resolve, 20))
      chat.say('again', '/work/shop')
      await settle()

      expect(starts.count).toBe(2)
      chat.close()
    })

    it('tells a reopened chat that Claude is still replying', async () => {
      const release = { done: false }
      const sessions = memorySessions({ '/work/shop': 'session-1' })
      const chat = createChat(
        () => {},
        { ...setup, sessions },
        slowQuery(release),
        async () => []
      )

      chat.say('hi', '/work/shop')
      await settle()

      expect(await chat.history('/work/shop')).toEqual({ lines: [], busy: true })
      release.done = true
      chat.close()
    })
  })
})
