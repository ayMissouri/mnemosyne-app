import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { TestRun, TestRunResult } from '../shared/practice'
import type { CommandRules } from './bash-commands'
import { findTestCommand } from './track-files'

export const exerciseFolder = /^\d{4}-[\w-]+$/

export async function runExerciseTests(
  trackPath: string,
  folder: string,
  rules: CommandRules,
  run: (command: string, cwd: string) => Promise<TestRun>
): Promise<TestRunResult> {
  if (!exerciseFolder.test(folder)) return { ran: false, reason: 'That is not an exercise folder.' }

  const cwd = join(trackPath, 'exercises', folder)
  const readme = await readFile(join(cwd, 'README.md'), 'utf8').catch(() => undefined)
  const command = readme === undefined ? undefined : findTestCommand(readme)
  if (!command) return { ran: false, reason: "This exercise's README doesn't name a test command." }

  if (!(await rules.isApproved(command))) {
    const answer = await rules.ask(command)
    if (answer === 'no')
      return { ran: false, reason: "The tests didn't run because the command wasn't allowed." }
    if (answer === 'always') await rules.approve(command)
  }
  return { ran: true, run: await run(command, cwd) }
}
