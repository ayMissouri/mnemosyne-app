import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { CommandAnswer } from './bash-commands'
import { runExerciseTests } from './exercise-tests'

let track: string

beforeEach(async () => {
  track = await mkdtemp(join(tmpdir(), 'mnemosyne-exercise-'))
  await mkdir(join(track, 'exercises', '0002-table-tests'), { recursive: true })
  await writeFile(
    join(track, 'exercises', '0002-table-tests', 'README.md'),
    '# Table tests\n\n```sh\ngo test ./...\n```\n'
  )
})

afterEach(async () => {
  await rm(track, { recursive: true, force: true })
})

function learner(answer: CommandAnswer, approved: string[] = []) {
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

const passing = async (command: string, cwd: string) => ({
  status: 'passed' as const,
  exitCode: 0,
  output: `${command} in ${cwd}`,
  durationMs: 5
})

describe('runExerciseTests', () => {
  it("runs the README's command in the exercise folder once the learner allows it", async () => {
    const rules = learner('always')
    const result = await runExerciseTests(track, '0002-table-tests', rules, passing)

    expect(result).toEqual({
      ran: true,
      run: {
        status: 'passed',
        exitCode: 0,
        output: `go test ./... in ${join(track, 'exercises', '0002-table-tests')}`,
        durationMs: 5
      }
    })
    expect(rules.asked).toEqual(['go test ./...'])
    expect(rules.approved).toEqual(['go test ./...'])
  })

  it('does not ask again for a command already allowed in the repo', async () => {
    const rules = learner('no', ['go test ./...'])
    expect((await runExerciseTests(track, '0002-table-tests', rules, passing)).ran).toBe(true)
    expect(rules.asked).toEqual([])
  })

  it('runs nothing when the learner says no', async () => {
    let ran = false
    const result = await runExerciseTests(track, '0002-table-tests', learner('no'), async () => {
      ran = true
      return passing('', '')
    })
    expect(result).toEqual({
      ran: false,
      reason: "The tests didn't run because the command wasn't allowed."
    })
    expect(ran).toBe(false)
  })

  it('needs a real exercise folder with a test command', async () => {
    const rules = learner('always')
    expect(await runExerciseTests(track, '../..', rules, passing)).toMatchObject({ ran: false })
    expect(await runExerciseTests(track, '0009-missing', rules, passing)).toMatchObject({
      ran: false,
      reason: "This exercise's README doesn't name a test command."
    })
    expect(rules.asked).toEqual([])
  })
})
