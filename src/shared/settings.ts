import { z } from 'zod'

export const settingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).default('system')
})

export const settingsUpdateSchema = settingsSchema.partial().strict()

export type Settings = z.infer<typeof settingsSchema>
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>
