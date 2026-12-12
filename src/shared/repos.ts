import { z } from 'zod'

export const repoSchema = z.object({
  path: z.string(),
  lastOpened: z.iso.datetime()
})

export type Repo = z.infer<typeof repoSchema>
