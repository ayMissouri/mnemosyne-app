import type { ChatEvent, ChatHistory, SendResult } from './chat'
import type { TestRunResult } from './practice'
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
  runExerciseTests: 'exercise:run-tests',
  searchTrack: 'track:search',
  openInEditor: 'editor:open'
} as const

export interface MnemosyneApi {
  getClaudeAuthStatus(): Promise<ClaudeAuthStatus>
  signInToClaude(): Promise<void>
  sendChat(text: string, repo?: string): Promise<SendResult>
  resetChat(repo?: string): Promise<void>
  stopChat(): Promise<void>
  chatHistory(repo: string): Promise<ChatHistory>
  answerQuestion(id: string, text: string): Promise<void>
  onChatEvent(listener: (event: ChatEvent, repo?: string) => void): () => void
  onShowTrack(listener: (shown: ShownTrack) => void): () => void
  getSettings(): Promise<Settings>
  updateSettings(update: SettingsUpdate): Promise<Settings>
  getLibrary(): Promise<LibraryRepo[]>
  onLibraryChanged(listener: (library: LibraryRepo[]) => void): () => void
  onTracksChanged(listener: () => void): () => void
  openRepo(): Promise<void>
  getTrack(path: string): Promise<TrackView>
  getProfile(): Promise<Profile | undefined>
  runExerciseTests(track: string, folder: string): Promise<TestRunResult>
  searchTrack(path: string, query: string): Promise<SearchResult[]>
  openInEditor(path: string, line?: number): Promise<void>
}
