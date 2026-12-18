import type { Options, SDKMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { dirname } from 'node:path'
import type { ChatEvent } from '../shared/chat'
import appNotes from './APP.md?raw'
import { claudeExecutable } from './claude'
import { appTools, type AskLearner, type Screens } from './app-tools'
import type { CommandRules } from './bash-commands'
import { learnerQuestions } from './learner-questions'
import { boundaryHook, writeBoundary, type Boundary } from './write-boundary'

export type QueryFunction = (params: {
  prompt: AsyncIterable<SDKUserMessage>
  options?: Options
}) => AsyncIterable<SDKMessage>

export type ChatSetup = {
  dataDirectory: string
  plugin: string
  profile: string
  commands: (repo: string) => CommandRules
  screens: Screens
}

type Session = {
  repo?: string
  inbox: ReturnType<typeof inbox>
  controller: AbortController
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
  ask: AskLearner = async () => undefined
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
    persistSession: false,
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

export function createChat(
  send: (event: ChatEvent) => void,
  setup: ChatSetup,
  query?: QueryFunction
) {
  let current: Session | undefined
  const questions = learnerQuestions(send)

  async function run(session: Session): Promise<void> {
    let lastEvent: ChatEvent | undefined
    try {
      const start = query ?? (await sdkQuery())
      const messages = start({
        prompt: session.inbox.messages(),
        options: chatOptions(setup, session.repo, session.controller, (text) => questions.ask(text))
      })
      for await (const message of messages) {
        for (const event of chatEvents(message)) {
          lastEvent = event
          send(event)
        }
      }
    } catch {
      if (!session.controller.signal.aborted && lastEvent?.type !== 'error') {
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

  function reset(): void {
    questions.cancelAll()
    current?.controller.abort()
    current?.inbox.close()
    current = undefined
  }

  function say(text: string, repo?: string): void {
    if (current && current.repo !== repo) reset()
    if (!current) {
      current = { repo, inbox: inbox(), controller: new AbortController() }
      void run(current)
    }
    current.inbox.push(learnerMessage(text))
  }

  return { say, reset, answer: questions.answer }
}
