import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findKnownRepo, isInside, readRepos, rememberRepo, samePath } from './repos'

let directory: string
let file: string
let shop: string
let blog: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mnemosyne-repos-'))
  file = join(directory, 'repos.json')
  shop = join(directory, 'shop')
  blog = join(directory, 'blog')
  await mkdir(shop)
  await mkdir(blog)
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('samePath', () => {
  it('ignores letter case on Windows and macOS only', () => {
    expect(samePath('/work/Shop', '/work/shop', 'win32')).toBe(true)
    expect(samePath('/work/Shop', '/work/shop', 'darwin')).toBe(true)
    expect(samePath('/work/Shop', '/work/shop', 'linux')).toBe(false)
  })

  it('treats a trailing separator as the same folder', () => {
    expect(samePath('/work/shop/', '/work/shop', 'linux')).toBe(true)
  })
})

describe('isInside', () => {
  it('accepts the folder itself and anything below it', () => {
    expect(isInside('/work/shop', '/work/shop', 'linux')).toBe(true)
    expect(isInside('/work/shop', '/work/shop/cmd/main.go', 'linux')).toBe(true)
  })

  it('rejects neighbours and paths that climb out', () => {
    expect(isInside('/work/shop', '/work/shopping/main.go', 'linux')).toBe(false)
    expect(isInside('/work/shop', '/work/shop/../blog/main.go', 'linux')).toBe(false)
    expect(isInside('/work/shop', '/etc/passwd', 'linux')).toBe(false)
  })

  it('ignores letter case on Windows and macOS only', () => {
    expect(isInside('/work/Shop', '/work/shop/main.go', 'darwin')).toBe(true)
    expect(isInside('/work/Shop', '/work/shop/main.go', 'linux')).toBe(false)
  })

  it('understands Windows paths', () => {
    expect(isInside('C:\\work\\Shop', 'c:\\work\\shop\\cmd\\main.go', 'win32')).toBe(true)
    expect(isInside('C:\\work\\shop', 'C:/work/shop/main.go', 'win32')).toBe(true)
    expect(isInside('C:\\work\\shop', 'D:\\work\\shop\\main.go', 'win32')).toBe(false)
    expect(isInside('C:\\work\\shop', 'C:\\work\\shopping\\main.go', 'win32')).toBe(false)
  })
})

describe('rememberRepo', () => {
  it('starts with no repos', async () => {
    expect(await readRepos(file)).toEqual([])
  })

  it('saves repos with the most recently opened first', async () => {
    await rememberRepo(file, shop, new Date('2026-12-01T09:00:00Z'))
    await rememberRepo(file, blog, new Date('2026-12-02T09:00:00Z'))

    expect(await readRepos(file)).toEqual([
      { path: blog, lastOpened: '2026-12-02T09:00:00.000Z' },
      { path: shop, lastOpened: '2026-12-01T09:00:00.000Z' }
    ])
  })

  it('moves a repo opened again to the top instead of adding it twice', async () => {
    await rememberRepo(file, shop, new Date('2026-12-01T09:00:00Z'))
    await rememberRepo(file, blog, new Date('2026-12-02T09:00:00Z'))
    await rememberRepo(file, shop, new Date('2026-12-03T09:00:00Z'))

    expect((await readRepos(file)).map((repo) => repo.path)).toEqual([shop, blog])
  })

  it('refuses something that is not a folder', async () => {
    const notes = join(directory, 'notes.txt')
    await writeFile(notes, 'hello')

    await expect(rememberRepo(file, notes)).rejects.toThrow('is not a folder')
    await expect(rememberRepo(file, join(directory, 'missing'))).rejects.toThrow()
    expect(await readRepos(file)).toEqual([])
  })
})

describe('findKnownRepo', () => {
  it('finds a remembered repo however its path is spelled, and nothing else', async () => {
    await rememberRepo(file, shop)

    expect(await findKnownRepo(file, join(shop, '.'))).toBe(shop)
    expect(await findKnownRepo(file, blog)).toBeUndefined()
  })
})
