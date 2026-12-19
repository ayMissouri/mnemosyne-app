import { z } from 'zod'
import type { SessionUsage } from '../shared/chat'
import { readJsonFile, writeJsonFile } from './json-file'
import { samePath } from './repos'

const usageSchema = z.object({
  inputTokens: z.number(),
  outputTokens: z.number(),
  costUsd: z.number()
})

const sessionsSchema = z.array(
  z.object({ repo: z.string(), sessionId: z.string(), usage: usageSchema.optional() })
)

type Saved = z.infer<typeof sessionsSchema>

async function readSessions(file: string): Promise<Saved> {
  const parsed = sessionsSchema.safeParse(await readJsonFile(file))
  return parsed.success ? parsed.data : []
}

export function chatSessions(file: string) {
  async function find(repo: string) {
    return (await readSessions(file)).find((saved) => samePath(saved.repo, repo))
  }

  async function replace(repo: string, entry?: Saved[number]): Promise<void> {
    const saved = await readSessions(file)
    const others = saved.filter((other) => !samePath(other.repo, repo))
    if (entry) await writeJsonFile(file, [...others, entry])
    else if (others.length !== saved.length) await writeJsonFile(file, others)
  }

  return {
    async load(repo: string): Promise<string | undefined> {
      return (await find(repo))?.sessionId
    },
    async loadUsage(repo: string): Promise<SessionUsage | undefined> {
      return (await find(repo))?.usage
    },
    async save(repo: string, sessionId: string): Promise<void> {
      const saved = await find(repo)
      const usage = saved?.sessionId === sessionId ? saved.usage : undefined
      await replace(repo, { repo, sessionId, ...(usage && { usage }) })
    },
    async saveUsage(repo: string, usage: SessionUsage): Promise<void> {
      const saved = await find(repo)
      if (saved) await replace(repo, { ...saved, usage })
    },
    forget: (repo: string) => replace(repo)
  }
}

export type ChatSessions = ReturnType<typeof chatSessions>
