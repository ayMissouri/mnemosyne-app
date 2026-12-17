import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { findKnownTrack, isKnownTrack, loadLibrary } from './library'
import { rememberRepo } from './repos'

let directory: string
let reposFile: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mnemosyne-library-'))
  reposFile = join(directory, 'repos.json')
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

it('lists each repo with its tracks, and marks repos that have gone missing', async () => {
  const shop = join(directory, 'shop')
  const blog = join(directory, 'blog')
  await mkdir(join(shop, '.mnemosyne', 'go-testing'), { recursive: true })
  await writeFile(join(shop, '.mnemosyne', 'go-testing', 'MISSION.md'), '# Mission\n')
  await mkdir(blog)

  await rememberRepo(reposFile, blog, new Date('2026-12-01T09:00:00Z'))
  await rememberRepo(reposFile, shop, new Date('2026-12-02T09:00:00Z'))
  await rm(blog, { recursive: true })

  expect(await loadLibrary(reposFile)).toEqual([
    {
      path: shop,
      lastOpened: '2026-12-02T09:00:00.000Z',
      found: true,
      tracks: [
        {
          name: 'go-testing',
          path: join(shop, '.mnemosyne', 'go-testing'),
          repo: shop,
          layout: 'folder'
        }
      ]
    },
    { path: blog, lastOpened: '2026-12-01T09:00:00.000Z', found: false, tracks: [] }
  ])
})

it('knows only the tracks inside remembered repos', async () => {
  const track = join(directory, 'shop', '.mnemosyne', 'go-testing')
  await mkdir(track, { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission\n')

  expect(await isKnownTrack(reposFile, track)).toBe(false)

  await rememberRepo(reposFile, join(directory, 'shop'))
  expect(await isKnownTrack(reposFile, track)).toBe(true)
  expect(await isKnownTrack(reposFile, join(directory, 'shop'))).toBe(false)
  expect(await isKnownTrack(reposFile, join(directory, 'elsewhere'))).toBe(false)
  expect(await findKnownTrack(reposFile, track)).toMatchObject({
    name: 'go-testing',
    repo: join(directory, 'shop')
  })
})
