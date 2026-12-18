import { stat } from 'node:fs/promises'
import { posix, resolve, win32 } from 'node:path'
import { z } from 'zod'
import { repoSchema, type Repo } from '../shared/repos'
import { readJsonFile, writeJsonFile } from './json-file'

const reposFileSchema = z.object({ repos: z.array(repoSchema) })

function normalised(path: string, platform: NodeJS.Platform): string {
  const resolved = (platform === 'win32' ? win32 : posix).resolve(path)
  // Windows and macOS file systems ignore letter case by default.
  return platform === 'linux' ? resolved : resolved.toLowerCase()
}

export function samePath(a: string, b: string, platform = process.platform): boolean {
  return normalised(a, platform) === normalised(b, platform)
}

export function isInside(parent: string, child: string, platform = process.platform): boolean {
  const paths = platform === 'win32' ? win32 : posix
  const inside = paths.relative(normalised(parent, platform), normalised(child, platform))
  return inside === '' || (!inside.startsWith('..') && !paths.isAbsolute(inside))
}

export async function readRepos(file: string): Promise<Repo[]> {
  const parsed = reposFileSchema.safeParse(await readJsonFile(file))
  return parsed.success ? parsed.data.repos : []
}

export async function findKnownRepo(file: string, path: string): Promise<string | undefined> {
  return (await readRepos(file)).find((repo) => samePath(repo.path, path))?.path
}

export async function rememberRepo(file: string, path: string, now = new Date()): Promise<Repo[]> {
  if (!(await stat(path)).isDirectory()) throw new Error(`${path} is not a folder`)

  const others = (await readRepos(file)).filter((repo) => !samePath(repo.path, path))
  const repos = [{ path: resolve(path), lastOpened: now.toISOString() }, ...others]
  await writeJsonFile(file, { repos })
  return repos
}
