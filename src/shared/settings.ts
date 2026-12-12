import { z } from 'zod'

const theme = z.enum(['system', 'light', 'dark'])
const editor = z.enum(['vscode', 'vscode-insiders', 'cursor', 'windsurf', 'vscodium'])

export const settingsSchema = z.object({
  theme: theme.default('system'),
  editor: editor.default('vscode')
})

export const settingsUpdateSchema = z.object({ theme, editor }).partial().strict()

export type Settings = z.infer<typeof settingsSchema>
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>
