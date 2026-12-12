import { stat } from 'node:fs/promises'
import type { LibraryRepo } from '../shared/library'
import { readRepos } from './repos'
import { findTracks } from './tracks'

async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

export async function loadLibrary(reposFile: string): Promise<LibraryRepo[]> {
  const repos = await readRepos(reposFile)
  return Promise.all(
    repos.map(async (repo) => {
      const found = await isFolder(repo.path)
      return { ...repo, found, tracks: found ? await findTracks(repo.path) : [] }
    })
  )
}
