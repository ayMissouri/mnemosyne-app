import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { plainOutput, runTests, shellFor } from './test-runner'

describe('shellFor', () => {
  it("uses the learner's login shell on macOS so their PATH is set up", () => {
    expect(shellFor('go test ./...', 'darwin', { SHELL: '/bin/bash' })).toEqual({
      file: '/bin/bash',
      args: ['-l', '-c', 'go test ./...']
    })
    expect(shellFor('go test ./...', 'darwin', {}).file).toBe('/bin/zsh')
  })

  it('uses cmd on Windows', () => {
    expect(
      shellFor('npm test && echo done', 'win32', { ComSpec: 'C:\\Windows\\System32\\cmd.exe' })
    ).toEqual({
      file: 'C:\\Windows\\System32\\cmd.exe',
      args: ['/d', '/s', '/c', '"npm test && echo done"']
    })
  })
})

describe('plainOutput', () => {
  it('drops colour codes and Windows line endings', () => {
    expect(plainOutput('\u001b[31mFAIL\u001b[0m cart\r\nok\r\n')).toBe('FAIL cart\nok\n')
  })
})

describe.skipIf(process.platform === 'win32')('runTests', () => {
  let folder: string

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'mnemosyne-tests-'))
  })

  afterAll(async () => {
    await rm(folder, { recursive: true, force: true })
  })

  it('passes when the command exits cleanly, keeping its output', async () => {
    const run = await runTests('echo ok; echo warn >&2', folder)
    expect(run).toMatchObject({ status: 'passed', exitCode: 0 })
    expect(run.output).toContain('ok\n')
    expect(run.output).toContain('warn\n')
  })

  it('fails when the command exits with an error', async () => {
    expect(await runTests('echo expected 3 got 2; exit 1', folder)).toMatchObject({
      status: 'failed',
      exitCode: 1,
      output: 'expected 3 got 2\n'
    })
  })

  it('runs in the exercise folder', async () => {
    expect((await runTests('pwd', folder)).output.trim()).toMatch(/mnemosyne-tests-/)
  })

  it('stops tests that run too long', async () => {
    const run = await runTests('sleep 5', folder, 200)
    expect(run.status).toBe('timed-out')
    expect(run.durationMs).toBeLessThan(4000)
  })
})
