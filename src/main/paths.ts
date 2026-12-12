import { app } from 'electron'
import { join } from 'node:path'

export function useTestDataDirectory(): void {
  const override = process.env['MNEMOSYNE_USER_DATA']
  if (override) app.setPath('userData', override)
}

export function settingsFile(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export function reposFile(): string {
  return join(app.getPath('userData'), 'repos.json')
}
