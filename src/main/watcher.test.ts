import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { rememberRepo } from './repos'
import { debounce, isRelevantChange, watchRepos } from './watcher'

describe('isRelevantChange', () => {
  it('ignores editor and system clutter', () => {
    expect(isRelevantChange('go-testing/NOTES.md')).toBe(true)
    expect(isRelevantChange(null)).toBe(true)
    expect(isRelevantChange('go-testing/.DS_Store')).toBe(false)
    expect(isRelevantChange('go-testing\\Thumbs.db')).toBe(false)
    expect(isRelevantChange('go-testing/NOTES.md~')).toBe(false)
    expect(isRelevantChange('settings.json.tmp')).toBe(false)
  })
})

describe('debounce', () => {
  it('runs once after the calls stop', () => {
    vi.useFakeTimers()
    const action = vi.fn()
    const call = debounce(action, 300)

    call()
    vi.advanceTimersByTime(200)
    call()
    vi.advanceTimersByTime(200)
    expect(action).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    expect(action).toHaveBeenCalledTimes(1)
    vi.useRealTimers()
  })
})

describe('watchRepos', () => {
  let directory: string
  let stop: () => void = () => {}

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'mnemosyne-watch-'))
  })

  afterEach(async () => {
    stop()
    await rm(directory, { recursive: true, force: true })
  })

  it('notices a new track file, and a .mnemosyne folder created later', async () => {
    const repo = join(directory, 'shop')
    await mkdir(join(repo, '.git'), { recursive: true })
    const reposFile = join(directory, 'repos.json')
    await rememberRepo(reposFile, repo)

    const onChange = vi.fn()
    const watcher = watchRepos(reposFile, onChange)
    stop = watcher.close
    await watcher.refresh()

    await mkdir(join(repo, '.mnemosyne'))
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 3000 })

    await watcher.refresh()
    onChange.mockClear()
    await mkdir(join(repo, '.mnemosyne', 'go-testing'))
    await writeFile(join(repo, '.mnemosyne', 'go-testing', 'MISSION.md'), '# Mission\n')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled(), { timeout: 3000 })
  })

  it('ignores changes to the code outside .mnemosyne', async () => {
    const repo = join(directory, 'shop')
    await mkdir(join(repo, '.git'), { recursive: true })
    await mkdir(join(repo, '.mnemosyne'))
    const reposFile = join(directory, 'repos.json')
    await rememberRepo(reposFile, repo)

    const onChange = vi.fn()
    const watcher = watchRepos(reposFile, onChange)
    stop = watcher.close
    await watcher.refresh()

    await writeFile(join(repo, 'main.go'), 'package main\n')
    await new Promise((done) => setTimeout(done, 600))
    expect(onChange).not.toHaveBeenCalled()
  })
})
