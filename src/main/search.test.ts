import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { searchTrack, snippetAround } from './search'
import { readTrackFiles } from './track-files'

describe('snippetAround', () => {
  it('returns the match with some context, ignoring case', () => {
    expect(snippetAround('Use t.Run to name each case.', 'T.RUN')).toBe(
      'Use t.Run to name each case.'
    )
    expect(snippetAround(`${'a'.repeat(100)} needle ${'b'.repeat(100)}`, 'needle')).toBe(
      `…${'a'.repeat(59)} needle ${'b'.repeat(59)}…`
    )
  })

  it('returns nothing without a match', () => {
    expect(snippetAround('nothing here', 'goroutine')).toBeUndefined()
  })
})

describe('searchTrack', () => {
  it('finds matches in lessons, reference documents, records, notes and the mission', async () => {
    const track = await mkdtemp(join(tmpdir(), 'mnemosyne-search-'))
    await mkdir(join(track, 'lessons'))
    await mkdir(join(track, 'reference'))
    await mkdir(join(track, 'learning-records'))
    await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n\nShip subtests at work.\n')
    await writeFile(join(track, 'NOTES.md'), 'Next: subtests exercise.\n')
    await writeFile(
      join(track, 'lessons', '0001-subtests.html'),
      '<title>Subtests</title><p>t.Run starts a subtest.</p><script>var subtest = 1</script>'
    )
    await writeFile(join(track, 'lessons', '0002-other.html'), '<title>Other</title><p>None.</p>')
    await writeFile(
      join(track, 'reference', 'glossary.html'),
      '<title>Glossary</title><dl><dt>Subtest</dt><dd>A named test inside a test.</dd></dl>'
    )
    await writeFile(join(track, 'learning-records', '0001-a.md'), '# Names subtests well\n\nYes.\n')

    const results = await searchTrack(track, await readTrackFiles(track), 'subtest')
    await rm(track, { recursive: true, force: true })

    expect(results.map((result) => [result.kind, result.title])).toEqual([
      ['lesson', 'Subtests'],
      ['reference', 'Glossary'],
      ['record', 'Names subtests well'],
      ['notes', 'Notes'],
      ['mission', 'Mission']
    ])
    expect(results[0]?.snippet).toBe('t.Run starts a subtest.')
    expect(results[2]?.snippet).toBe('Yes.')
    expect(results[4]?.snippet).toBe('Ship subtests at work.')
  })
})
