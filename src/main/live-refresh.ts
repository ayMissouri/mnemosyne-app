import { BrowserWindow } from 'electron'
import { channels } from '../shared/api'
import { loadLibrary } from './library'
import { reposFile } from './paths'
import { watchRepos } from './watcher'

let watcher: ReturnType<typeof watchRepos> | undefined

export async function broadcastChanges(): Promise<void> {
  const library = await loadLibrary(reposFile())
  for (const window of BrowserWindow.getAllWindows()) {
    window.webContents.send(channels.libraryChanged, library)
    window.webContents.send(channels.tracksChanged)
  }
}

export async function refreshWatches(): Promise<void> {
  await watcher?.refresh()
}

export function startLiveRefresh(): void {
  watcher = watchRepos(reposFile(), () => {
    void refreshWatches()
    void broadcastChanges()
  })
  void refreshWatches()
}
