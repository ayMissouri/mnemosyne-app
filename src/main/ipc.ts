import { ipcMain } from 'electron'
import { z } from 'zod'
import { channels } from '../shared/api'

const pingMessage = z.string().min(1).max(200)

export function ping(input: unknown): string {
  return `pong: ${pingMessage.parse(input)}`
}

export function registerIpcHandlers(): void {
  ipcMain.handle(channels.ping, (_event, input: unknown) => ping(input))
}
