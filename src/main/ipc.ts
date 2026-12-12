import { BrowserWindow, dialog, ipcMain } from 'electron'
import { z } from 'zod'
import { channels } from '../shared/api'
import { isKnownTrack, loadLibrary } from './library'
import { reposFile, settingsFile } from './paths'
import { rememberRepo } from './repos'
import { readSettings, updateSettings } from './settings'
import { allowTrack } from './track-content'
import { readTrackFiles } from './track-files'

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

  ipcMain.handle(channels.getTrack, async (_event, input: unknown) => {
    const path = z.string().parse(input)
    if (!(await isKnownTrack(reposFile(), path)))
      throw new Error('That folder is not a known track')
    return { ...(await readTrackFiles(path)), contentUrl: allowTrack(path) }
  })
}
