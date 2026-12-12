import { readdir, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { Track } from '../shared/tracks'

async function exists(path: string, kind: 'file' | 'folder'): Promise<boolean> {
  try {
    const entry = await stat(path)
    return kind === 'file' ? entry.isFile() : entry.isDirectory()
  } catch {
    return false
  }
}

async function tracksRoot(repo: string): Promise<string | undefined> {
  const hidden = join(repo, '.mnemosyne')
  if (await exists(hidden, 'folder')) return hidden
  // Outside a project, the plugin keeps tracks directly in the folder it was run in.
  if (!(await exists(join(repo, '.git'), 'folder'))) return repo
  return undefined
}

export async function findTracks(repo: string): Promise<Track[]> {
  const root = await tracksRoot(repo)
  if (!root) return []

  if (await exists(join(root, 'MISSION.md'), 'file')) {
    return [{ name: basename(repo), path: root, repo, layout: 'flat' }]
  }

  const folders = (await readdir(root, { withFileTypes: true })).filter(
    (entry) => entry.isDirectory() && !entry.name.startsWith('.')
  )
  const tracks: Track[] = []
  for (const folder of folders) {
    const path = join(root, folder.name)
    if (await exists(join(path, 'MISSION.md'), 'file')) {
      tracks.push({ name: folder.name, path, repo, layout: 'folder' })
    }
  }
  return tracks.sort((a, b) => a.name.localeCompare(b.name))
}
