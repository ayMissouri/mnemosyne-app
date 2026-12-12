import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findTracks } from './tracks'

let repo: string

async function addFile(...segments: string[]): Promise<void> {
  const path = join(repo, ...segments)
  await mkdir(join(path, '..'), { recursive: true })
  await writeFile(path, '# Mission\n')
}

beforeEach(async () => {
  repo = join(await mkdtemp(join(tmpdir(), 'mnemosyne-tracks-')), 'shop')
  await mkdir(join(repo, '.git'), { recursive: true })
})

afterEach(async () => {
  await rm(join(repo, '..'), { recursive: true, force: true })
})

describe('findTracks', () => {
  it('finds no tracks in a project without .mnemosyne', async () => {
    await addFile('docs', 'MISSION.md')
    expect(await findTracks(repo)).toEqual([])
  })

  it('finds each track folder in .mnemosyne, sorted by name', async () => {
    await addFile('.mnemosyne', 'go-testing', 'MISSION.md')
    await addFile('.mnemosyne', 'debugging', 'MISSION.md')

    expect(await findTracks(repo)).toEqual([
      {
        name: 'debugging',
        path: join(repo, '.mnemosyne', 'debugging'),
        repo: repo,
        layout: 'folder'
      },
      {
        name: 'go-testing',
        path: join(repo, '.mnemosyne', 'go-testing'),
        repo: repo,
        layout: 'folder'
      }
    ])
  })

  it('skips folders without a mission and hidden folders', async () => {
    await addFile('.mnemosyne', 'go-testing', 'MISSION.md')
    await addFile('.mnemosyne', 'scratch', 'NOTES.md')
    await addFile('.mnemosyne', '.cache', 'MISSION.md')

    expect((await findTracks(repo)).map((track) => track.name)).toEqual(['go-testing'])
  })

  it('treats a flat workspace as one track named after the repo', async () => {
    await addFile('.mnemosyne', 'MISSION.md')

    expect(await findTracks(repo)).toEqual([
      { name: 'shop', path: join(repo, '.mnemosyne'), repo: repo, layout: 'flat' }
    ])
  })

  it('finds tracks directly in a folder that is not a project', async () => {
    await rm(join(repo, '.git'), { recursive: true })
    await addFile('learning-go', 'MISSION.md')

    expect(await findTracks(repo)).toEqual([
      { name: 'learning-go', path: join(repo, 'learning-go'), repo: repo, layout: 'folder' }
    ])
  })
})
