import type { Settings, SettingsUpdate } from './settings'

export const channels = {
  getSettings: 'settings:get',
  updateSettings: 'settings:update'
} as const

export interface MnemosyneApi {
  getSettings(): Promise<Settings>
  updateSettings(update: SettingsUpdate): Promise<Settings>
}
