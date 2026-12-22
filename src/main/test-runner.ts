import { spawn } from 'node:child_process'
import type { TestRun } from '../shared/practice'

const outputLimit = 200_000

export function shellFor(
  command: string,
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env
): { file: string; args: string[] } {
  if (platform === 'win32') {
    return { file: env['ComSpec'] ?? 'cmd.exe', args: ['/d', '/s', '/c', `"${command}"`] }
  }
  return { file: env['SHELL'] || '/bin/zsh', args: ['-l', '-c', command] }
}

export function plainOutput(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, '').replace(/\r\n?/g, '\n')
}

function stopTree(pid: number | undefined): void {
  if (pid === undefined) return
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(pid), '/t', '/f'], { windowsHide: true })
    return
  }
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    // The process group has already gone.
  }
}

export function runTests(command: string, cwd: string, timeoutMs = 120_000): Promise<TestRun> {
  const started = Date.now()
  const { file, args } = shellFor(command)

  return new Promise((resolve) => {
    let output = ''
    let timedOut = false
    const child = spawn(file, args, {
      cwd,
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' },
      detached: process.platform !== 'win32',
      windowsHide: true,
      windowsVerbatimArguments: process.platform === 'win32'
    })

    const collect = (chunk: Buffer) => {
      output += chunk.toString()
      if (output.length > outputLimit * 2) output = output.slice(-outputLimit)
    }
    child.stdout.on('data', collect)
    child.stderr.on('data', collect)

    const timer = setTimeout(() => {
      timedOut = true
      stopTree(child.pid)
    }, timeoutMs)

    const finish = (exitCode: number | null, failure?: Error) => {
      clearTimeout(timer)
      const text = plainOutput(failure ? `${output}${failure.message}\n` : output)
      resolve({
        status: timedOut ? 'timed-out' : exitCode === 0 ? 'passed' : 'failed',
        exitCode,
        output: text.length > outputLimit ? text.slice(-outputLimit) : text,
        durationMs: Date.now() - started
      })
    }
    child.once('error', (error) => finish(null, error))
    child.once('close', (code) => finish(code))
  })
}
