import type { ChatEvent } from './chat'
import type { Profile } from './profile'
import type { ClaudeAuthStatus } from './claude'
import type { LibraryRepo } from './library'
import type { Settings, SettingsUpdate } from './settings'
import type { SearchResult, TrackView } from './track-files'
import type { Track } from './tracks'

export const channels = {
  getClaudeAuthStatus: 'claude:auth-status',
  signInToClaude: 'claude:sign-in',
  sendChat: 'chat:send',
  resetChat: 'chat:reset',
  answerQuestion: 'chat:answer',
  chatEvent: 'chat:event',
  showResume: 'screen:show-resume',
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
  resetChat(): Promise<void>
  answerQuestion(id: string, text: string): Promise<void>
  onChatEvent(listener: (event: ChatEvent) => void): () => void
  onShowResume(listener: (track: Track) => void): () => void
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
