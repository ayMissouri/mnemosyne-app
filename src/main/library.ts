import { stat } from 'node:fs/promises'
import type { LibraryRepo } from '../shared/library'
import { isInside, readRepos, samePath } from './repos'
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

export async function isKnownTrack(reposFile: string, path: string): Promise<boolean> {
  const library = await loadLibrary(reposFile)
  return library.some((repo) => repo.tracks.some((track) => samePath(track.path, path)))
}

export async function isInsideKnownRepo(reposFile: string, path: string): Promise<boolean> {
  return (await readRepos(reposFile)).some((repo) => isInside(repo.path, path))
}
