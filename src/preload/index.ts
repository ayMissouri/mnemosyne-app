import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { channels, type MnemosyneApi } from '../shared/api'
import type { ChatEvent } from '../shared/chat'
import type { LibraryRepo } from '../shared/library'
import type { Track } from '../shared/tracks'

const api: MnemosyneApi = {
  getClaudeAuthStatus: () => ipcRenderer.invoke(channels.getClaudeAuthStatus),
  signInToClaude: () => ipcRenderer.invoke(channels.signInToClaude),
  sendChat: (text, repo) => ipcRenderer.invoke(channels.sendChat, text, repo),
  resetChat: () => ipcRenderer.invoke(channels.resetChat),
  answerQuestion: (id, text) => ipcRenderer.invoke(channels.answerQuestion, id, text),
  onChatEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, event: ChatEvent) => listener(event)
    ipcRenderer.on(channels.chatEvent, handler)
    return () => ipcRenderer.removeListener(channels.chatEvent, handler)
  },
  onShowResume: (listener) => {
    const handler = (_event: IpcRendererEvent, track: Track) => listener(track)
    ipcRenderer.on(channels.showResume, handler)
    return () => ipcRenderer.removeListener(channels.showResume, handler)
  },
  getSettings: () => ipcRenderer.invoke(channels.getSettings),
  updateSettings: (update) => ipcRenderer.invoke(channels.updateSettings, update),
  getLibrary: () => ipcRenderer.invoke(channels.getLibrary),
  onLibraryChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, library: LibraryRepo[]) => listener(library)
    ipcRenderer.on(channels.libraryChanged, handler)
    return () => ipcRenderer.removeListener(channels.libraryChanged, handler)
  },
  onTracksChanged: (listener) => {
    const handler = () => listener()
    ipcRenderer.on(channels.tracksChanged, handler)
    return () => ipcRenderer.removeListener(channels.tracksChanged, handler)
  },
  openRepo: () => ipcRenderer.invoke(channels.openRepo),
  getTrack: (path) => ipcRenderer.invoke(channels.getTrack, path),
  getProfile: () => ipcRenderer.invoke(channels.getProfile),
  searchTrack: (path, query) => ipcRenderer.invoke(channels.searchTrack, path, query),
  openInEditor: (path, line) => ipcRenderer.invoke(channels.openInEditor, path, line)
}

contextBridge.exposeInMainWorld('mnemosyne', api)
