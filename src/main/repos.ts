import { stat } from 'node:fs/promises'
import { isAbsolute, relative, resolve } from 'node:path'
import { z } from 'zod'
import { repoSchema, type Repo } from '../shared/repos'
import { readJsonFile, writeJsonFile } from './json-file'

const reposFileSchema = z.object({ repos: z.array(repoSchema) })

export function samePath(a: string, b: string, platform = process.platform): boolean {
  const first = resolve(a)
  const second = resolve(b)
  // Windows and macOS file systems ignore letter case by default.
  return platform === 'linux' ? first === second : first.toLowerCase() === second.toLowerCase()
}

export function isInside(parent: string, child: string, platform = process.platform): boolean {
  const fold = (path: string) =>
    platform === 'linux' ? resolve(path) : resolve(path).toLowerCase()
  const inside = relative(fold(parent), fold(child))
  return inside === '' || (!inside.startsWith('..') && !isAbsolute(inside))
}

export async function readRepos(file: string): Promise<Repo[]> {
  const parsed = reposFileSchema.safeParse(await readJsonFile(file))
  return parsed.success ? parsed.data.repos : []
}

export async function rememberRepo(file: string, path: string, now = new Date()): Promise<Repo[]> {
  if (!(await stat(path)).isDirectory()) throw new Error(`${path} is not a folder`)

  const others = (await readRepos(file)).filter((repo) => !samePath(repo.path, path))
  const repos = [{ path: resolve(path), lastOpened: now.toISOString() }, ...others]
  await writeJsonFile(file, { repos })
  return repos
}
