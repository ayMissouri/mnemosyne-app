import { app } from 'electron'
import { homedir } from 'node:os'
import { join } from 'node:path'

export function useTestDataDirectory(): void {
  const override = process.env['MNEMOSYNE_USER_DATA']
  if (override) app.setPath('userData', override)
}

export function settingsFile(): string {
  return join(app.getPath('userData'), 'settings.json')
}

export function pluginDirectory(): string {
  return app.isPackaged ? join(process.resourcesPath, 'plugin') : join(app.getAppPath(), 'plugin')
}

export function profileFile(): string {
  return join(homedir(), '.mnemosyne', 'PROFILE.md')
}

export function commandsFile(): string {
  return join(app.getPath('userData'), 'commands.json')
}

export function chatSessionsFile(): string {
  return join(app.getPath('userData'), 'chat-sessions.json')
}

export function reposFile(): string {
  return join(app.getPath('userData'), 'repos.json')
}
