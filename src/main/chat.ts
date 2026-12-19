import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { dirname } from 'node:path'
import type { ChatEvent } from '../shared/chat'
import appNotes from './APP.md?raw'
import { claudeExecutable } from './claude'
import { appTools, type AskLearner, type Screens } from './app-tools'
import type { CommandRules } from './bash-commands'
import { historyLines } from './chat-history'
import type { ChatSessions } from './chat-sessions'
import { learnerQuestions } from './learner-questions'
import { boundaryHook, writeBoundary, type Boundary } from './write-boundary'

type Conversation = AsyncIterable<SDKMessage> & { interrupt?(): Promise<unknown> }

export type QueryFunction = (params: {
  prompt: AsyncIterable<SDKUserMessage>
  options?: Options
}) => Conversation

export type ChatSetup = {
  dataDirectory: string
  plugin: string
  profile: string
  commands: (repo: string) => CommandRules
  screens: Screens
  sessions: ChatSessions
}

type Session = {
  repo?: string
  inbox: ReturnType<typeof inbox>
  controller: AbortController
  query?: Conversation
  stopping?: boolean
}

async function sdkQuery(): Promise<QueryFunction> {
  const { query } = await import('@anthropic-ai/claude-agent-sdk')
  return query
}

function inbox() {
  const waiting: SDKUserMessage[] = []
  let wake: (() => void) | undefined
  let closed = false

  return {
    push(message: SDKUserMessage) {
      waiting.push(message)
      wake?.()
    },
    close() {
      closed = true
      wake?.()
    },
    async *messages(): AsyncGenerator<SDKUserMessage> {
      while (true) {
        const next = waiting.shift()
        if (next) {
          yield next
          continue
        }
        if (closed) return
        await new Promise<void>((resolve) => (wake = resolve))
        wake = undefined
      }
    }
  }
}

function learnerMessage(text: string): SDKUserMessage {
  return { type: 'user', message: { role: 'user', content: text }, parent_tool_use_id: null }
}

export function chatOptions(
  { dataDirectory, plugin, profile, commands, screens }: ChatSetup,
  repo: string | undefined,
  abortController: AbortController,
  ask: AskLearner = async () => undefined,
  resume?: string
): Options {
  const cwd = repo ?? dataDirectory
  const boundary: Boundary = {
    cwd,
    repo,
    profile,
    plugin,
    commands: repo ? commands(repo) : undefined
  }
  return {
    pathToClaudeCodeExecutable: claudeExecutable(),
    cwd,
    abortController,
    plugins: [{ type: 'local', path: plugin, skipMcpDiscovery: true }],
    skills: ['mnemosyne:mnemosyne'],
    systemPrompt: {
      type: 'preset',
      preset: 'claude_code',
      append: `${appNotes}- The learner profile on this computer is \`${profile}\`.\n`
    },
    tools: ['Skill', 'Read', 'Grep', 'Glob', 'Write', 'Edit', 'Bash'],
    canUseTool: writeBoundary(boundary),
    hooks: { PreToolUse: [boundaryHook(boundary)] },
    mcpServers: { mnemosyne: appTools(repo, screens, ask) },
    additionalDirectories: [plugin, dirname(profile)],
    settingSources: [],
    persistSession: repo !== undefined,
    ...(resume && { resume }),
    includePartialMessages: true
  }
}

export function chatEvents(message: SDKMessage): ChatEvent[] {
  if (message.type === 'stream_event') {
    const { event } = message
    if (message.parent_tool_use_id !== null || event.type !== 'content_block_delta') return []
    return event.delta.type === 'text_delta' ? [{ type: 'text', text: event.delta.text }] : []
  }

  if (message.type === 'result') {
    if (message.subtype !== 'success') {
      return [{ type: 'error', message: 'Claude stopped before finishing that reply.' }]
    }
    return message.is_error
      ? [{ type: 'error', message: message.result }]
      : [{ type: 'reply-end', text: message.result }]
  }

  return []
}

async function sdkHistory(sessionId: string, repo: string) {
  const { getSessionMessages } = await import('@anthropic-ai/claude-agent-sdk')
  return getSessionMessages(sessionId, { dir: repo })
}

export function createChat(
  send: (event: ChatEvent) => void,
  setup: ChatSetup,
  query?: QueryFunction,
  readHistory: typeof sdkHistory = sdkHistory
) {
  let current: Session | undefined
  const questions = learnerQuestions(send)
  const { sessions } = setup

  async function run(session: Session): Promise<void> {
    const { repo } = session
    let lastEvent: ChatEvent | undefined
    let savedId = repo ? await sessions.load(repo) : undefined
    try {
      const start = query ?? (await sdkQuery())
      session.query = start({
        prompt: session.inbox.messages(),
        options: chatOptions(
          setup,
          repo,
          session.controller,
          (text) => questions.ask(text),
          savedId
        )
      })
      for await (const message of session.query) {
        if (repo && message.type === 'system' && message.subtype === 'init') {
          if (message.session_id !== savedId) await sessions.save(repo, message.session_id)
          savedId = message.session_id
        }
        if (message.type === 'result' && session.stopping) {
          session.stopping = false
          lastEvent = { type: 'reply-end', text: '' }
          send(lastEvent)
          continue
        }
        for (const event of chatEvents(message)) {
          lastEvent = event
          send(event)
        }
      }
    } catch {
      if (session.controller.signal.aborted) return
      if (repo && lastEvent === undefined) await sessions.forget(repo)
      if (lastEvent?.type !== 'error') {
        send({
          type: 'error',
          message: 'Lost the connection to Claude Code. Send your message again.'
        })
      }
    } finally {
      if (current === session) {
        current = undefined
        questions.cancelAll()
      }
    }
  }

  function close(): void {
    questions.cancelAll()
    current?.controller.abort()
    current?.inbox.close()
    current = undefined
  }

  async function reset(repo?: string): Promise<void> {
    close()
    if (repo) await sessions.forget(repo)
  }

  async function stop(): Promise<void> {
    if (!current?.query?.interrupt) return
    current.stopping = true
    questions.cancelAll()
    await current.query.interrupt()
  }

  function say(text: string, repo?: string): void {
    if (current && current.repo !== repo) close()
    if (!current) {
      current = { repo, inbox: inbox(), controller: new AbortController() }
      void run(current)
    }
    current.inbox.push(learnerMessage(text))
  }

  async function history(repo: string) {
    const sessionId = await sessions.load(repo)
    if (!sessionId) return []
    return historyLines(await readHistory(sessionId, repo).catch(() => []))
  }

  return { say, reset, close, stop, history, answer: questions.answer }
}
