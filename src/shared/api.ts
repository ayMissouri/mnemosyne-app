import type { ChatEvent, HistoryLine } from './chat'
import type { Profile } from './profile'
import type { ClaudeAuthStatus } from './claude'
import type { LibraryRepo } from './library'
import type { Settings, SettingsUpdate } from './settings'
import type { SearchResult, TrackView } from './track-files'
import type { ShownTrack } from './tracks'

export const channels = {
  getClaudeAuthStatus: 'claude:auth-status',
  signInToClaude: 'claude:sign-in',
  sendChat: 'chat:send',
  resetChat: 'chat:reset',
  closeChat: 'chat:close',
  stopChat: 'chat:stop',
  chatHistory: 'chat:history',
  answerQuestion: 'chat:answer',
  chatEvent: 'chat:event',
  showTrack: 'screen:show-track',
  getSettings: 'settings:get',
  updateSettings: 'settings:update',
  getLibrary: 'library:get',
  libraryChanged: 'library:changed',
  tracksChanged: 'tracks:changed',
  openRepo: 'repos:open',
  getTrack: 'track:get',
  getProfile: 'profile:get',
  searchTrack: 'track:search',
  openInEditor: 'editor:open'
} as const

export interface MnemosyneApi {
  getClaudeAuthStatus(): Promise<ClaudeAuthStatus>
  signInToClaude(): Promise<void>
  sendChat(text: string, repo?: string): Promise<void>
  resetChat(repo?: string): Promise<void>
  closeChat(): Promise<void>
  stopChat(): Promise<void>
  chatHistory(repo: string): Promise<HistoryLine[]>
  answerQuestion(id: string, text: string): Promise<void>
  onChatEvent(listener: (event: ChatEvent) => void): () => void
  onShowTrack(listener: (shown: ShownTrack) => void): () => void
  getSettings(): Promise<Settings>
  updateSettings(update: SettingsUpdate): Promise<Settings>
  getLibrary(): Promise<LibraryRepo[]>
  onLibraryChanged(listener: (library: LibraryRepo[]) => void): () => void
  onTracksChanged(listener: () => void): () => void
  openRepo(): Promise<void>
  getTrack(path: string): Promise<TrackView>
  getProfile(): Promise<Profile | undefined>
  searchTrack(path: string, query: string): Promise<SearchResult[]>
  openInEditor(path: string, line?: number): Promise<void>
}
