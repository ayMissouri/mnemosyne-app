import type { LibraryRepo } from './library'
import type { Settings, SettingsUpdate } from './settings'
import type { TrackFiles } from './track-files'

export const channels = {
  getSettings: 'settings:get',
  updateSettings: 'settings:update',
  getLibrary: 'library:get',
  libraryChanged: 'library:changed',
  openRepo: 'repos:open',
  getTrack: 'track:get'
} as const

export interface MnemosyneApi {
  getSettings(): Promise<Settings>
  updateSettings(update: SettingsUpdate): Promise<Settings>
  getLibrary(): Promise<LibraryRepo[]>
  onLibraryChanged(listener: (library: LibraryRepo[]) => void): () => void
  openRepo(): Promise<void>
  getTrack(path: string): Promise<TrackFiles>
}
