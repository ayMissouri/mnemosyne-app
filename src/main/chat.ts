import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { dirname } from 'node:path'
import type { ChatEvent, ChatHistory, ChatProblem, SendResult, SessionUsage } from '../shared/chat'
import appNotes from './APP.md?raw'
import { claudeExecutable } from './claude'
import { appTools, type AskLearner, type Screens } from './app-tools'
import type { CommandRules } from './bash-commands'
import { historyLines } from './chat-history'
import {
  chatError,
  problemFromAssistantError,
  problemFromText,
  problemFromThrown,
  toMilliseconds
} from './chat-problems'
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
  busy?: boolean
  idle?: ReturnType<typeof setTimeout>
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

export function sessionUsage(message: SDKMessage): SessionUsage | undefined {
  if (message.type !== 'result' || !message.usage) return undefined
  const { usage, total_cost_usd: costUsd } = message
  const inputTokens =
    usage.input_tokens + usage.cache_read_input_tokens + usage.cache_creation_input_tokens
  const outputTokens = usage.output_tokens
  if (inputTokens + outputTokens === 0) return undefined
  return { inputTokens, outputTokens, costUsd }
}

export type TurnProblem = { problem?: ChatProblem; resetsAt?: number }

export function noteProblem(message: SDKMessage, seen: TurnProblem): void {
  if (message.type === 'assistant' && message.error) {
    seen.problem ??= problemFromAssistantError(message.error)
  }
  if (message.type === 'rate_limit_event' && message.rate_limit_info.status === 'rejected') {
    seen.problem = 'usage-limit'
    const { resetsAt } = message.rate_limit_info
    if (resetsAt !== undefined) seen.resetsAt = toMilliseconds(resetsAt)
  }
}

export function chatEvents(message: SDKMessage, seen: TurnProblem = {}): ChatEvent[] {
  if (message.type === 'stream_event') {
    const { event } = message
    if (message.parent_tool_use_id !== null || event.type !== 'content_block_delta') return []
    return event.delta.type === 'text_delta' ? [{ type: 'text', text: event.delta.text }] : []
  }

  if (message.type === 'result') {
    if (message.subtype !== 'success') return [chatError(seen.problem ?? 'stopped')]
    if (!message.is_error) return [{ type: 'reply-end', text: message.result }]
    const problem = seen.problem ?? problemFromText(message.result) ?? 'other'
    return [chatError(problem, message.result, seen.resetsAt)]
  }

  return []
}

async function sdkHistory(sessionId: string, repo: string) {
  const { getSessionMessages } = await import('@anthropic-ai/claude-agent-sdk')
  return getSessionMessages(sessionId, { dir: repo })
}

export function createChat(
  send: (event: ChatEvent, repo?: string) => void,
  setup: ChatSetup,
  query?: QueryFunction,
  readHistory: typeof sdkHistory = sdkHistory,
  idleMs = 10 * 60_000
) {
  let current: Session | undefined
  const questions = learnerQuestions((event) => send(event, current?.repo))
  const { sessions } = setup

  function setBusy(session: Session, busy: boolean): void {
    if (session.busy === busy) return
    session.busy = busy
    send({ type: 'busy', busy }, session.repo)
    clearTimeout(session.idle)
    if (!busy && current === session) {
      session.idle = setTimeout(() => current === session && close(), idleMs)
      session.idle.unref?.()
    }
  }

  async function run(session: Session): Promise<void> {
    const { repo } = session
    const emit = (event: ChatEvent) => {
      send(event, repo)
      if (event.type === 'reply-end' || event.type === 'error') setBusy(session, false)
    }
    let lastEvent: ChatEvent | undefined
    let seen: TurnProblem = {}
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
        const usage = sessionUsage(message)
        if (usage) {
          emit({ type: 'usage', usage })
          if (repo) await sessions.saveUsage(repo, usage)
        }
        if (repo && message.type === 'system' && message.subtype === 'init') {
          if (message.session_id !== savedId) await sessions.save(repo, message.session_id)
          savedId = message.session_id
        }
        if (message.type === 'result' && session.stopping) {
          session.stopping = false
          lastEvent = { type: 'reply-end', text: '' }
          emit(lastEvent)
          continue
        }
        noteProblem(message, seen)
        for (const event of chatEvents(message, seen)) {
          lastEvent = event
          emit(event)
        }
        if (message.type === 'result') seen = {}
      }
    } catch (error) {
      if (session.controller.signal.aborted) return
      if (repo && lastEvent === undefined) await sessions.forget(repo)
      if (lastEvent?.type !== 'error') emit(chatError(seen.problem ?? problemFromThrown(error)))
    } finally {
      clearTimeout(session.idle)
      if (session.busy) {
        session.busy = false
        send({ type: 'busy', busy: false }, repo)
      }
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

  function say(text: string, repo?: string): SendResult {
    if (current && current.repo !== repo) {
      if (current.busy)
        return current.repo ? { sent: false, busyIn: current.repo } : { sent: false }
      close()
    }
    if (!current) {
      current = { repo, inbox: inbox(), controller: new AbortController() }
      void run(current)
    }
    setBusy(current, true)
    current.inbox.push(learnerMessage(text))
    return { sent: true }
  }

  async function history(repo: string): Promise<ChatHistory> {
    const busy = current?.repo === repo && current.busy === true
    const sessionId = await sessions.load(repo)
    if (!sessionId) return busy ? { lines: [], busy } : { lines: [] }
    const lines = historyLines(await readHistory(sessionId, repo).catch(() => []))
    const usage = await sessions.loadUsage(repo)
    return { lines, ...(usage && { usage }), ...(busy && { busy }) }
  }

  return { say, reset, close, stop, history, answer: questions.answer }
}
