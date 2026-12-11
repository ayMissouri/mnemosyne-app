import { contextBridge, ipcRenderer } from 'electron'
import { channels, type MnemosyneApi } from '../shared/api'

const api: MnemosyneApi = {
  getSettings: () => ipcRenderer.invoke(channels.getSettings),
  updateSettings: (update) => ipcRenderer.invoke(channels.updateSettings, update)
}

contextBridge.exposeInMainWorld('mnemosyne', api)
