import type { PermissionResult } from '@anthropic-ai/claude-agent-sdk'

export type CommandAnswer = 'no' | 'once' | 'always'

export type CommandRules = {
  isApproved(command: string): Promise<boolean>
  approve(command: string): Promise<void>
  ask(command: string): Promise<CommandAnswer>
}

const shellSyntax = /[;&|<>`$(){}\r\n]/
const readOnlyGit = new Set([
  'status',
  'log',
  'diff',
  'show',
  'blame',
  'ls-files',
  'rev-parse',
  'describe',
  'shortlog'
])
const writingGitFlags = /^--(output|no-index)/

function words(command: string): string[] {
  return command
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/['"]/g, ''))
}

export function hasShellSyntax(command: string): boolean {
  return shellSyntax.test(command)
}

export function isReadOnlyGit(command: string): boolean {
  const [program, subcommand, ...rest] = words(command)
  return (
    program === 'git' &&
    subcommand !== undefined &&
    readOnlyGit.has(subcommand) &&
    !rest.some((word) => writingGitFlags.test(word))
  )
}

const allow = (input: Record<string, unknown>): PermissionResult => ({
  behavior: 'allow',
  updatedInput: input
})

export async function decideCommand(
  input: Record<string, unknown>,
  rules: CommandRules | undefined
): Promise<PermissionResult> {
  const command = input['command']
  if (typeof command !== 'string' || !command.trim()) {
    return { behavior: 'deny', message: 'There is no command to run.' }
  }
  if (hasShellSyntax(command)) {
    return {
      behavior: 'deny',
      message: 'Run one command at a time, with no pipes, redirects, variables or chaining.'
    }
  }
  if (isReadOnlyGit(command)) return allow(input)
  if (!rules) {
    return { behavior: 'deny', message: 'Commands only run while a track is open.' }
  }
  if (await rules.isApproved(command)) return allow(input)

  const answer = await rules.ask(command)
  if (answer === 'always') await rules.approve(command)
  return answer === 'no'
    ? {
        behavior: 'deny',
        message: 'The learner did not allow that command. Ask them to run it in their own terminal.'
      }
    : allow(input)
}
