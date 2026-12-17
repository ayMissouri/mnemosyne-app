import { stat } from 'node:fs/promises'
import type { LibraryRepo } from '../shared/library'
import type { Track } from '../shared/tracks'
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

export async function findKnownTrack(reposFile: string, path: string): Promise<Track | undefined> {
  const library = await loadLibrary(reposFile)
  return library.flatMap((repo) => repo.tracks).find((track) => samePath(track.path, path))
}

export async function isKnownTrack(reposFile: string, path: string): Promise<boolean> {
  return (await findKnownTrack(reposFile, path)) !== undefined
}

export async function isInsideKnownRepo(reposFile: string, path: string): Promise<boolean> {
  return (await readRepos(reposFile)).some((repo) => isInside(repo.path, path))
}
