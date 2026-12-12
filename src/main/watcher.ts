import { watch, type FSWatcher } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { readRepos } from './repos'

const noise = /(^|[\\/])(\.DS_Store|Thumbs\.db)$|~$|\.(tmp|swp)$/

export function isRelevantChange(file: string | null): boolean {
  return !file || !noise.test(file)
}

export function debounce(action: () => void, wait: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  return () => {
    clearTimeout(timer)
    timer = setTimeout(action, wait)
  }
}

async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

interface Watch {
  path: string
  recursive: boolean
  only?: string
}

async function wantedWatches(reposFile: string): Promise<Watch[]> {
  const watches: Watch[] = []
  for (const repo of await readRepos(reposFile)) {
    if (!(await isFolder(repo.path))) continue
    const hidden = join(repo.path, '.mnemosyne')
    if (await isFolder(hidden)) watches.push({ path: hidden, recursive: true })

    if (await isFolder(join(repo.path, '.git'))) {
      watches.push({ path: repo.path, recursive: false, only: '.mnemosyne' })
    } else {
      watches.push({ path: repo.path, recursive: true })
    }
  }
  return watches
}

export function watchRepos(reposFile: string, onChange: () => void) {
  const active = new Map<string, FSWatcher>()
  const notify = debounce(onChange, 300)

  function start({ path, recursive, only }: Watch): FSWatcher | undefined {
    try {
      const watcher = watch(path, { recursive }, (_event, file) => {
        if (only && file !== only) return
        if (isRelevantChange(file)) notify()
      })
      watcher.on('error', () => {
        watcher.close()
        active.delete(`${path}|${recursive}`)
      })
      return watcher
    } catch {
      return undefined
    }
  }

  async function refresh(): Promise<void> {
    const wanted = new Map(
      (await wantedWatches(reposFile)).map((w) => [`${w.path}|${w.recursive}`, w])
    )
    for (const [key, watcher] of active) {
      if (!wanted.has(key)) {
        watcher.close()
        active.delete(key)
      }
    }
    for (const [key, watch] of wanted) {
      if (active.has(key)) continue
      const watcher = start(watch)
      if (watcher) active.set(key, watcher)
    }
  }

  function close(): void {
    for (const watcher of active.values()) watcher.close()
    active.clear()
  }

  return { refresh, close }
}
