import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { settingsSchema, settingsUpdateSchema, type Settings } from '../shared/settings'

export async function readSettings(file: string): Promise<Settings> {
  let raw: unknown
  try {
    raw = JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return settingsSchema.parse({})
  }

  const parsed = settingsSchema.safeParse(raw)
  return parsed.success ? parsed.data : settingsSchema.parse({})
}

async function writeSettings(file: string, settings: Settings): Promise<void> {
  await mkdir(dirname(file), { recursive: true })
  // Writing to a temporary file first means a crash mid-write never leaves a half-written settings file.
  const temporary = `${file}.tmp`
  await writeFile(temporary, `${JSON.stringify(settings, null, 2)}\n`)
  await rename(temporary, file)
}

export async function updateSettings(file: string, update: unknown): Promise<Settings> {
  const changes = settingsUpdateSchema.parse(update)
  const settings = { ...(await readSettings(file)), ...changes }
  await writeSettings(file, settings)
  return settings
}
