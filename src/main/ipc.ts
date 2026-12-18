import { app, BrowserWindow, dialog, ipcMain, type WebContents } from 'electron'
import { z } from 'zod'
import { channels } from '../shared/api'
import { createChat } from './chat'
import { readProfile } from './profile'
import { commandRules } from './command-prompt'
import { checkClaudeAuth, startClaudeSignIn } from './claude'
import { findKnownTrack, isKnownTrack, loadLibrary } from './library'
import { pluginDirectory, profileFile, reposFile, settingsFile } from './paths'
import { findKnownRepo, rememberRepo } from './repos'
import { searchTrack } from './search'
import { readSettings, updateSettings } from './settings'
import { broadcastChanges, refreshWatches } from './live-refresh'
import { openInEditor } from './open-in-editor'
import { allowTrack } from './track-content'
import { readTrackFiles } from './track-files'

async function knownRepo(input: unknown): Promise<string | undefined> {
  if (input === undefined) return undefined
  const repo = await findKnownRepo(reposFile(), z.string().parse(input))
  if (!repo) throw new Error('That folder is not a known repository')
  return repo
}

async function knownTrack(input: unknown): Promise<string> {
  const path = z.string().parse(input)
  if (!(await isKnownTrack(reposFile(), path))) throw new Error('That folder is not a known track')
  return path
}

export function registerIpcHandlers(): void {
  let chatWindow: WebContents | undefined
  const chat = createChat(
    (event) => {
      if (chatWindow && !chatWindow.isDestroyed()) chatWindow.send(channels.chatEvent, event)
    },
    {
      dataDirectory: app.getPath('userData'),
      plugin: pluginDirectory(),
      profile: profileFile(),
      commands: (repo) => commandRules(repo, () => chatWindow),
      screens: {
        showResume: async (path) => {
          const track = await findKnownTrack(reposFile(), path)
          if (!track) return false
          await broadcastChanges()
          if (chatWindow && !chatWindow.isDestroyed()) chatWindow.send(channels.showResume, track)
          return true
        }
      }
    }
  )

  ipcMain.handle(channels.getClaudeAuthStatus, checkClaudeAuth)
  ipcMain.handle(channels.signInToClaude, startClaudeSignIn)
  ipcMain.handle(channels.sendChat, async (event, text: unknown, repo: unknown) => {
    chatWindow = event.sender
    chat.say(z.string().trim().min(1).max(10_000).parse(text), await knownRepo(repo))
  })
  ipcMain.handle(channels.resetChat, () => chat.reset())
  ipcMain.handle(channels.answerQuestion, (_event, id: unknown, text: unknown) => {
    const answered = chat.answer(
      z.string().parse(id),
      z.string().trim().min(1).max(10_000).parse(text)
    )
    if (!answered) throw new Error('Claude is no longer waiting for that answer')
  })
  ipcMain.handle(channels.getSettings, () => readSettings(settingsFile()))
  ipcMain.handle(channels.updateSettings, (_event, update: unknown) =>
    updateSettings(settingsFile(), update)
  )

  ipcMain.handle(channels.getLibrary, () => loadLibrary(reposFile()))
  ipcMain.handle(channels.openRepo, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const options = { title: 'Open a repository', properties: ['openDirectory' as const] }
    const choice = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)

    const folder = choice.filePaths[0]
    if (choice.canceled || !folder) return

    await rememberRepo(reposFile(), folder)
    await refreshWatches()
    await broadcastChanges()
  })

  ipcMain.handle(channels.getProfile, () => readProfile(profileFile()))
  ipcMain.handle(channels.getTrack, async (_event, input: unknown) => {
    const path = await knownTrack(input)
    return { ...(await readTrackFiles(path)), contentUrl: allowTrack(path) }
  })
  ipcMain.handle(channels.searchTrack, async (_event, input: unknown, query: unknown) => {
    const path = await knownTrack(input)
    const words = z.string().trim().min(1).max(200).parse(query)
    return searchTrack(path, await readTrackFiles(path), words)
  })
  ipcMain.handle(channels.openInEditor, (_event, path: unknown, line: unknown) =>
    openInEditor(z.string().parse(path), z.number().int().positive().optional().parse(line))
  )
}
