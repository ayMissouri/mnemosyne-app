import { contextBridge, ipcRenderer } from 'electron'
import { channels, type MnemosyneApi } from '../shared/api'

const api: MnemosyneApi = {
  ping: (message) => ipcRenderer.invoke(channels.ping, message)
}

contextBridge.exposeInMainWorld('mnemosyne', api)
