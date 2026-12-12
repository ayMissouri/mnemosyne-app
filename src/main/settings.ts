import { settingsSchema, settingsUpdateSchema, type Settings } from '../shared/settings'
import { readJsonFile, writeJsonFile } from './json-file'

export async function readSettings(file: string): Promise<Settings> {
  const parsed = settingsSchema.safeParse(await readJsonFile(file))
  return parsed.success ? parsed.data : settingsSchema.parse({})
}

export async function updateSettings(file: string, update: unknown): Promise<Settings> {
  const changes = settingsUpdateSchema.parse(update)
  const settings = { ...(await readSettings(file)), ...changes }
  await writeJsonFile(file, settings)
  return settings
}
