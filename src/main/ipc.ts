import { app, BrowserWindow, dialog, ipcMain, type WebContents } from 'electron'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { channels } from '../shared/api'
import { createChat } from './chat'
import { chatSessions } from './chat-sessions'
import { readProfile } from './profile'
import { runTests } from './test-runner'
import { commandRules } from './command-prompt'
import { runExerciseTests } from './exercise-tests'
import { checkClaudeAuth, startClaudeSignIn } from './claude'
import { findKnownTrack, isKnownTrack, loadLibrary } from './library'
import { chatSessionsFile, pluginDirectory, profileFile, reposFile, settingsFile } from './paths'
import { findKnownRepo, rememberRepo } from './repos'
import { searchTrack } from './search'
import { readSettings, updateSettings } from './settings'
import { broadcastChanges, refreshWatches } from './live-refresh'
import { openInEditor } from './open-in-editor'
import { allowTrack } from './track-content'
import { readTrackFiles } from './track-files'

async function isFile(path: string): Promise<boolean> {
  return (await stat(path).catch(() => undefined))?.isFile() ?? false
}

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
    (event, repo) => {
      if (chatWindow && !chatWindow.isDestroyed()) {
        chatWindow.send(channels.chatEvent, { event, repo })
      }
    },
    {
      dataDirectory: app.getPath('userData'),
      plugin: pluginDirectory(),
      profile: profileFile(),
      commands: (repo) => commandRules(repo, () => chatWindow),
      sessions: chatSessions(chatSessionsFile()),
      screens: {
        showTrack: async (path, lesson) => {
          const track = await findKnownTrack(reposFile(), path)
          if (!track) return 'no-track'
          if (lesson !== undefined && !(await isFile(join(track.path, 'lessons', lesson)))) {
            return 'no-lesson'
          }
          await broadcastChanges()
          if (chatWindow && !chatWindow.isDestroyed()) {
            chatWindow.send(channels.showTrack, { track, lesson })
          }
          return 'shown'
        }
      }
    }
  )

  ipcMain.handle(channels.getClaudeAuthStatus, checkClaudeAuth)
  ipcMain.handle(channels.signInToClaude, startClaudeSignIn)
  ipcMain.handle(channels.sendChat, async (event, text: unknown, repo: unknown) => {
    chatWindow = event.sender
    return chat.say(z.string().trim().min(1).max(10_000).parse(text), await knownRepo(repo))
  })
  ipcMain.handle(channels.resetChat, async (_event, repo: unknown) =>
    chat.reset(await knownRepo(repo))
  )
  ipcMain.handle(channels.stopChat, () => chat.stop())
  ipcMain.handle(channels.chatHistory, async (_event, repo: unknown) => {
    const known = await knownRepo(repo)
    return known ? chat.history(known) : { lines: [] }
  })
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
  ipcMain.handle(channels.runExerciseTests, async (event, input: unknown, folder: unknown) => {
    const track = await findKnownTrack(reposFile(), await knownTrack(input))
    if (!track) throw new Error('That folder is not a known track')
    const rules = commandRules(track.repo, () => event.sender, 'exercise')
    return runExerciseTests(track.path, z.string().parse(folder), rules, runTests)
  })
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
