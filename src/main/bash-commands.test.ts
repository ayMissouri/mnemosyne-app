import { describe, expect, it } from 'vitest'
import { decideCommand, hasShellSyntax, isReadOnlyGit, type CommandAnswer } from './bash-commands'

describe('isReadOnlyGit', () => {
  it('accepts git commands that only look at the repo', () => {
    expect(isReadOnlyGit('git status')).toBe(true)
    expect(isReadOnlyGit('git log --oneline -5')).toBe(true)
    expect(isReadOnlyGit('git diff HEAD~1 -- cart/cart.go')).toBe(true)
  })

  it('refuses git commands that change things or reach outside the repo', () => {
    expect(isReadOnlyGit('git commit -m "done"')).toBe(false)
    expect(isReadOnlyGit('git checkout main')).toBe(false)
    expect(isReadOnlyGit('git -c core.pager=sh log')).toBe(false)
    expect(isReadOnlyGit('git diff --output=notes.txt')).toBe(false)
    expect(isReadOnlyGit("git diff '--no-index' /etc/hosts cart.go")).toBe(false)
    expect(isReadOnlyGit('gitk')).toBe(false)
  })
})

describe('hasShellSyntax', () => {
  it('spots chaining, pipes, redirects and substitution', () => {
    for (const command of [
      'git status; rm -rf .',
      'go test | tee out',
      'git log > x',
      'echo $(whoami)',
      'npm test && npm publish',
      '(rm x)'
    ]) {
      expect(hasShellSyntax(command)).toBe(true)
    }
    expect(hasShellSyntax('go test ./... -run TestCart')).toBe(false)
  })
})

describe('decideCommand', () => {
  function rules(answer: CommandAnswer, approved: string[] = []) {
    const asked: string[] = []
    return {
      asked,
      approved,
      isApproved: async (command: string) => approved.includes(command),
      approve: async (command: string) => void approved.push(command),
      ask: async (command: string) => {
        asked.push(command)
        return answer
      }
    }
  }

  it('runs read-only git without asking', async () => {
    const learner = rules('no')
    expect((await decideCommand({ command: 'git status' }, learner)).behavior).toBe('allow')
    expect(learner.asked).toEqual([])
  })

  it('runs commands the learner already approved', async () => {
    const learner = rules('no', ['go test ./...'])
    expect((await decideCommand({ command: 'go test ./...' }, learner)).behavior).toBe('allow')
    expect(learner.asked).toEqual([])
  })

  it('asks the learner about anything else and remembers "always"', async () => {
    const learner = rules('always')
    expect((await decideCommand({ command: 'go test ./...' }, learner)).behavior).toBe('allow')
    expect(learner.asked).toEqual(['go test ./...'])
    expect(learner.approved).toEqual(['go test ./...'])
  })

  it('runs a command once without remembering it', async () => {
    const learner = rules('once')
    expect((await decideCommand({ command: 'npm test' }, learner)).behavior).toBe('allow')
    expect(learner.approved).toEqual([])
  })

  it('refuses when the learner says no', async () => {
    const result = await decideCommand({ command: 'rm -rf node_modules' }, rules('no'))
    expect(result).toEqual({ behavior: 'deny', message: expect.stringContaining('did not allow') })
  })

  it('refuses shell syntax and commands outside a track without asking', async () => {
    const learner = rules('always')
    expect((await decideCommand({ command: 'go test && rm x' }, learner)).behavior).toBe('deny')
    expect((await decideCommand({ command: 'go test ./...' }, undefined)).behavior).toBe('deny')
    expect((await decideCommand({ command: 42 }, learner)).behavior).toBe('deny')
    expect(learner.asked).toEqual([])
  })
})
