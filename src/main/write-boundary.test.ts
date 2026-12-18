import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { boundaryHook, decide, guard, type Boundary } from './write-boundary'

const repo = join('/work', 'shop')
const boundary: Boundary = {
  cwd: repo,
  repo,
  profile: join('/home', 'ahmed', '.mnemosyne', 'PROFILE.md'),
  plugin: join('/app', 'plugin')
}

function verdict(toolName: string, input: Record<string, unknown>, within = boundary) {
  return decide(within, toolName, input).behavior
}

describe('reading', () => {
  it('reads anywhere in the repo, the plugin and the profile folder', () => {
    expect(verdict('Read', { file_path: join(repo, 'cart', 'cart.go') })).toBe('allow')
    expect(verdict('Read', { file_path: 'cart/cart_test.go' })).toBe('allow')
    expect(verdict('Read', { file_path: join('/app', 'plugin', 'skills', 'SKILL.md') })).toBe(
      'allow'
    )
    expect(verdict('Grep', { pattern: 'func Test' })).toBe('allow')
    expect(verdict('Glob', { pattern: '**/*.go', path: join(repo, 'cart') })).toBe('allow')
  })

  it('reads nothing outside them', () => {
    expect(verdict('Read', { file_path: join('/home', 'ahmed', '.ssh', 'id_ed25519') })).toBe(
      'deny'
    )
    expect(verdict('Read', { file_path: '../other/secrets.env' })).toBe('deny')
    expect(verdict('Grep', { pattern: 'token', path: '/etc' })).toBe('deny')
    expect(verdict('Glob', { pattern: '/etc/**/*.conf' })).toBe('deny')
  })
})

describe('writing', () => {
  it('writes in the .mnemosyne folder and the profile', () => {
    const lesson = join(repo, '.mnemosyne', 'go-testing', 'lessons', '01-tables.html')
    expect(verdict('Write', { file_path: lesson })).toBe('allow')
    expect(verdict('Edit', { file_path: '.mnemosyne/go-testing/NOTES.md' })).toBe('allow')
    expect(verdict('Write', { file_path: boundary.profile })).toBe('allow')
  })

  it('understands profile paths written from the home folder', () => {
    expect(verdict('Edit', { file_path: '~/.mnemosyne/PROFILE.md' })).toBe('allow')
    expect(verdict('Read', { file_path: '~/.mnemosyne/PROFILE.md' })).toBe('allow')
    expect(verdict('Write', { file_path: '~/.bashrc' })).toBe('deny')
    expect(verdict('Read', { file_path: '~/.ssh/id_ed25519' })).toBe('deny')
  })

  it("keeps the tracks out of the repo's history through its local exclude file", () => {
    expect(verdict('Edit', { file_path: join(repo, '.git', 'info', 'exclude') })).toBe('allow')
    expect(verdict('Edit', { file_path: join(repo, '.git', 'config') })).toBe('deny')
    expect(verdict('Edit', { file_path: join(repo, '.gitignore') })).toBe('deny')
  })

  it("leaves the learner's code to the learner", () => {
    const result = decide(boundary, 'Edit', { file_path: join(repo, 'cart', 'cart.go') })

    expect(result).toEqual({ behavior: 'deny', message: expect.stringContaining('learner') })
    expect(verdict('Write', { file_path: '.mnemosyne/../cart/cart.go' })).toBe('deny')
    expect(verdict('Write', { file_path: join('/home', 'ahmed', '.mnemosyne', 'notes.md') })).toBe(
      'deny'
    )
    expect(verdict('NotebookEdit', { notebook_path: join(repo, 'explore.ipynb') })).toBe('deny')
  })

  it('writes only the profile when the chat is not in a repo', () => {
    const home: Boundary = { ...boundary, cwd: '/data', repo: undefined }

    expect(verdict('Write', { file_path: boundary.profile }, home)).toBe('allow')
    expect(
      verdict('Write', { file_path: join('/data', '.mnemosyne', 'x', 'NOTES.md') }, home)
    ).toBe('deny')
  })
})

describe('commands', () => {
  it('runs read-only git and refuses other commands when there is no one to ask', async () => {
    expect((await guard(boundary, 'Bash', { command: 'git log --oneline' })).behavior).toBe('allow')
    expect((await guard(boundary, 'Bash', { command: 'rm -rf .' })).behavior).toBe('deny')
  })
})

describe('boundaryHook', () => {
  async function hookDecision(toolName: string, input: Record<string, unknown>) {
    const learnerSaysNo = {
      isApproved: async () => false,
      approve: async () => {},
      ask: async () => 'no' as const
    }
    const [hook] = boundaryHook({ ...boundary, commands: learnerSaysNo }).hooks
    const output = await hook!(
      {
        hook_event_name: 'PreToolUse',
        tool_name: toolName,
        tool_input: input,
        tool_use_id: 'tool-1',
        session_id: 'session-1',
        transcript_path: '',
        cwd: repo
      },
      'tool-1',
      { signal: new AbortController().signal }
    )
    return 'hookSpecificOutput' in output ? output.hookSpecificOutput : undefined
  }

  it('settles every tool call before Claude Code can approve it on its own', async () => {
    expect(await hookDecision('Read', { file_path: join(repo, 'go.mod') })).toEqual({
      hookEventName: 'PreToolUse',
      permissionDecision: 'allow'
    })
    expect(await hookDecision('Bash', { command: 'cat /etc/passwd' })).toEqual({
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: expect.stringContaining('learner')
    })
  })
})

describe('other tools', () => {
  it('allows the skill and refuses everything else', () => {
    expect(verdict('Skill', { skill: 'mnemosyne:mnemosyne' })).toBe('allow')
    expect(verdict('mcp__mnemosyne__update_resume', { track: 'go-testing' })).toBe('allow')
    expect(verdict('mcp__github__create_issue', { title: 'x' })).toBe('deny')
    expect(verdict('WebFetch', { url: 'https://example.com' })).toBe('deny')
  })

  it('refuses paths that are not text', () => {
    expect(verdict('Read', { file_path: 42 })).toBe('deny')
  })
})
