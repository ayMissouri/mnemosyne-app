import { ipcMain } from 'electron'
import { channels } from '../shared/api'
import { settingsFile } from './paths'
import { readSettings, updateSettings } from './settings'

export function registerIpcHandlers(): void {
  ipcMain.handle(channels.getSettings, () => readSettings(settingsFile()))
  ipcMain.handle(channels.updateSettings, (_event, update: unknown) =>
    updateSettings(settingsFile(), update)
  )
}
