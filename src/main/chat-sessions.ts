import { z } from 'zod'
import { readJsonFile, writeJsonFile } from './json-file'
import { samePath } from './repos'

const sessionsSchema = z.array(z.object({ repo: z.string(), sessionId: z.string() }))

type Saved = z.infer<typeof sessionsSchema>

async function readSessions(file: string): Promise<Saved> {
  const parsed = sessionsSchema.safeParse(await readJsonFile(file))
  return parsed.success ? parsed.data : []
}

export function chatSessions(file: string) {
  return {
    async load(repo: string): Promise<string | undefined> {
      return (await readSessions(file)).find((saved) => samePath(saved.repo, repo))?.sessionId
    },
    async save(repo: string, sessionId: string): Promise<void> {
      const others = (await readSessions(file)).filter((saved) => !samePath(saved.repo, repo))
      await writeJsonFile(file, [...others, { repo, sessionId }])
    },
    async forget(repo: string): Promise<void> {
      const saved = await readSessions(file)
      const others = saved.filter((entry) => !samePath(entry.repo, repo))
      if (others.length !== saved.length) await writeJsonFile(file, others)
    }
  }
}

export type ChatSessions = ReturnType<typeof chatSessions>
