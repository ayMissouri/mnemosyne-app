import { contextBridge, ipcRenderer } from 'electron'
import { channels, type MnemosyneApi } from '../shared/api'

const api: MnemosyneApi = {
  getSettings: () => ipcRenderer.invoke(channels.getSettings),
  updateSettings: (update) => ipcRenderer.invoke(channels.updateSettings, update),
  listRepos: () => ipcRenderer.invoke(channels.listRepos),
  openRepo: () => ipcRenderer.invoke(channels.openRepo)
}

contextBridge.exposeInMainWorld('mnemosyne', api)
