import { BrowserWindow, dialog, ipcMain } from 'electron'
import { channels } from '../shared/api'
import { loadLibrary } from './library'
import { reposFile, settingsFile } from './paths'
import { rememberRepo } from './repos'
import { readSettings, updateSettings } from './settings'

export function registerIpcHandlers(): void {
  ipcMain.handle(channels.getSettings, () => readSettings(settingsFile()))
  ipcMain.handle(channels.updateSettings, (_event, update: unknown) =>
    updateSettings(settingsFile(), update)
  )

  ipcMain.handle(channels.getLibrary, () => loadLibrary(reposFile()))
  ipcMain.handle(channels.openRepo, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const options = { title: 'Open a repository', properties: ['openDirectory' as const] }
    const choice = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)

    const folder = choice.filePaths[0]
    if (choice.canceled || !folder) return

    await rememberRepo(reposFile(), folder)
    event.sender.send(channels.libraryChanged, await loadLibrary(reposFile()))
  })
}
