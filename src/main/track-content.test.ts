import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ net: {}, protocol: {} }))

const { allowTrack, resolveTrackFile } = await import('./track-content')

const root = resolve('/work/shop/.mnemosyne/go-testing')

describe('resolveTrackFile', () => {
  it('serves files from lessons, reference and assets', () => {
    expect(resolveTrackFile(root, '/lessons/0001-intro.html')).toBe(
      join(root, 'lessons', '0001-intro.html')
    )
    expect(resolveTrackFile(root, '/reference/glossary.html')).toBe(
      join(root, 'reference', 'glossary.html')
    )
    expect(resolveTrackFile(root, '/assets/lesson.css')).toBe(join(root, 'assets', 'lesson.css'))
    expect(resolveTrackFile(root, '/lessons/0001%20intro.html')).toBe(
      join(root, 'lessons', '0001 intro.html')
    )
  })

  it('refuses the rest of the track', () => {
    expect(resolveTrackFile(root, '/MISSION.md')).toBeUndefined()
    expect(resolveTrackFile(root, '/learning-records/0001-a.md')).toBeUndefined()
    expect(resolveTrackFile(root, '/')).toBeUndefined()
  })

  it('refuses paths that climb out of the track', () => {
    expect(resolveTrackFile(root, '/lessons/../../../.git/config')).toBeUndefined()
    expect(resolveTrackFile(root, '/lessons/%2e%2e/%2e%2e/secret')).toBeUndefined()
    expect(resolveTrackFile(root, '/lessons/..%2f..%2f..%2fsecret')).toBeUndefined()
    expect(resolveTrackFile(root, '/lessons/%E0%A4%A')).toBeUndefined()
  })
})

describe('allowTrack', () => {
  it('gives each track a stable address', () => {
    expect(allowTrack(root)).toBe(allowTrack(root))
    expect(allowTrack(root)).toMatch(/^mnemosyne-track:\/\/[0-9a-f]{16}\/$/)
    expect(allowTrack(root)).not.toBe(allowTrack(resolve('/work/blog/.mnemosyne/go')))
  })
})
