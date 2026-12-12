import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkClaudeAuth, claudeExecutable, claudeSignInCommand } from './claude'

let folder: string

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'mnemosyne-claude-'))
})

afterEach(async () => {
  vi.unstubAllEnvs()
  await rm(folder, { recursive: true, force: true })
})

async function fakeClaude(output: string): Promise<string> {
  const windows = process.platform === 'win32'
  const executable = join(folder, windows ? 'claude.cmd' : 'claude')
  const script = windows
    ? `@echo off\r\necho ${output}\r\n`
    : `#!/bin/sh\nprintf '%s\\n' '${output}'\n`
  await writeFile(executable, script)
  if (!windows) await chmod(executable, 0o755)
  vi.stubEnv('MNEMOSYNE_CLAUDE', executable)
  return executable
}

describe('claudeExecutable', () => {
  it('resolves the native binary bundled with the Agent SDK', () => {
    const executable = claudeExecutable()
    expect(executable).toContain(`claude-agent-sdk-${process.platform}-${process.arch}`)
    expect(executable).toMatch(process.platform === 'win32' ? /claude\.exe$/ : /claude$/)
  })

  it('uses the executable override', async () => {
    const override = await fakeClaude('{"loggedIn":false}')
    expect(claudeExecutable()).toBe(override)
  })
})

describe('checkClaudeAuth', () => {
  it('returns signed in without exposing account details', async () => {
    await fakeClaude('{"loggedIn":true,"email":"private@example.com","token":"hidden"}')
    await expect(checkClaudeAuth()).resolves.toEqual({ state: 'signed-in' })
  })

  it('returns signed out', async () => {
    await fakeClaude('{"loggedIn":false}')
    await expect(checkClaudeAuth()).resolves.toEqual({ state: 'signed-out' })
  })

  it('reports an unreadable status', async () => {
    await fakeClaude('not-json')
    await expect(checkClaudeAuth()).resolves.toEqual({
      state: 'unavailable',
      message: 'Mnemosyne could not check Claude Code. Try again.'
    })
  })
})

describe('claudeSignInCommand', () => {
  it('opens Claude Code subscription sign-in in Terminal on macOS', () => {
    expect(claudeSignInCommand('/opt/Mnemosyne/claude', 'darwin')).toEqual({
      command: 'open',
      args: ['-a', 'Terminal', '/opt/Mnemosyne/claude', '--args', 'auth', 'login', '--claudeai']
    })
  })

  it('opens a new command window on Windows', () => {
    vi.stubEnv('ComSpec', 'C:\\Windows\\System32\\cmd.exe')
    expect(claudeSignInCommand('C:\\Program Files\\Mnemosyne\\claude.exe', 'win32')).toEqual({
      command: 'C:\\Windows\\System32\\cmd.exe',
      args: [
        '/d',
        '/s',
        '/c',
        'start',
        '',
        'C:\\Program Files\\Mnemosyne\\claude.exe',
        'auth',
        'login',
        '--claudeai'
      ]
    })
  })

  it('rejects unsupported platforms', () => {
    expect(() => claudeSignInCommand('/usr/bin/claude', 'linux')).toThrow(
      'Claude Code sign-in is supported on macOS and Windows'
    )
  })
})
