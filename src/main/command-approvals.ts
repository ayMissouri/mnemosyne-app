import { z } from 'zod'
import { readJsonFile, writeJsonFile } from './json-file'

const approvalsSchema = z.record(z.string(), z.array(z.string()))

async function readApprovals(file: string): Promise<Record<string, string[]>> {
  const parsed = approvalsSchema.safeParse(await readJsonFile(file))
  return parsed.success ? parsed.data : {}
}

export async function approvedCommands(file: string, repo: string): Promise<string[]> {
  return (await readApprovals(file))[repo] ?? []
}

export async function approveCommand(file: string, repo: string, command: string): Promise<void> {
  const approvals = await readApprovals(file)
  const commands = approvals[repo] ?? []
  if (commands.includes(command)) return
  await writeJsonFile(file, { ...approvals, [repo]: [...commands, command] })
}
