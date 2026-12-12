import { shell } from 'electron'
import { editorUrl } from './editor'
import { isInsideKnownRepo } from './library'
import { reposFile, settingsFile } from './paths'
import { readSettings } from './settings'

export async function openInEditor(path: string, line?: number): Promise<void> {
  if (!(await isInsideKnownRepo(reposFile(), path))) {
    throw new Error('That file is not inside one of your repositories')
  }
  const { editor } = await readSettings(settingsFile())
  await shell.openExternal(editorUrl(editor, path, line))
}
