import { execFile, spawn } from 'node:child_process'
import { z } from 'zod'
import type { ClaudeAuthStatus } from '../shared/claude'

const authStatusSchema = z.object({ loggedIn: z.boolean() })

export function claudeExecutable(): string {
  const override = process.env['MNEMOSYNE_CLAUDE']
  if (override) return override

  const extension = process.platform === 'win32' ? '.exe' : ''
  const binary = `@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/claude${extension}`
  return require.resolve(binary).replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked')
}

export function claudeSignInCommand(
  executable: string,
  platform: NodeJS.Platform = process.platform
): { command: string; args: string[] } {
  const loginArgs = ['auth', 'login', '--claudeai']
  if (platform === 'darwin') {
    return { command: 'open', args: ['-a', 'Terminal', executable, '--args', ...loginArgs] }
  }
  if (platform === 'win32') {
    return {
      command: process.env['ComSpec'] ?? 'cmd.exe',
      args: ['/d', '/s', '/c', 'start', '', executable, ...loginArgs]
    }
  }
  throw new Error('Claude Code sign-in is supported on macOS and Windows')
}

function authStatusCommand(executable: string): { command: string; args: string[] } {
  if (process.platform === 'win32' && executable.toLowerCase().endsWith('.cmd')) {
    return {
      command: process.env['ComSpec'] ?? 'cmd.exe',
      args: ['/d', '/s', '/c', executable, 'auth', 'status']
    }
  }
  return { command: executable, args: ['auth', 'status'] }
}

function readAuthStatus(executable: string): Promise<string> {
  const { command, args } = authStatusCommand(executable)
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: 10_000, windowsHide: true }, (error, stdout) => {
      if (error && !stdout.trim()) reject(error)
      else resolve(stdout)
    })
  })
}

export async function checkClaudeAuth(): Promise<ClaudeAuthStatus> {
  try {
    const output = await readAuthStatus(claudeExecutable())
    const { loggedIn } = authStatusSchema.parse(JSON.parse(output))
    return { state: loggedIn ? 'signed-in' : 'signed-out' }
  } catch {
    return {
      state: 'unavailable',
      message: 'Mnemosyne could not check Claude Code. Try again.'
    }
  }
}

export function startClaudeSignIn(): Promise<void> {
  const { command, args } = claudeSignInCommand(claudeExecutable())
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { detached: true, stdio: 'ignore' })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })
}
