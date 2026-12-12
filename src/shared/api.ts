import type { Repo } from './repos'
import type { Settings, SettingsUpdate } from './settings'

export const channels = {
  getSettings: 'settings:get',
  updateSettings: 'settings:update',
  listRepos: 'repos:list',
  openRepo: 'repos:open'
} as const

export interface MnemosyneApi {
  getSettings(): Promise<Settings>
  updateSettings(update: SettingsUpdate): Promise<Settings>
  listRepos(): Promise<Repo[]>
  openRepo(): Promise<Repo[]>
}
