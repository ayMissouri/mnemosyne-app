import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  findTestCommand,
  parseExercise,
  parseLearningRecord,
  parseMission,
  parseNotes,
  readTrackFiles
} from './track-files'

const mission = `# Mission: Go testing

## Why
Take payments tickets from report to merged fix on my own by March.

## Success looks like
- Write table-driven tests for a handler
- Find a failing case with a debugger

## Constraints
- Two evenings a week

## Out of scope
- Fuzzing
`

const notes = `Stopped halfway through lesson 3, before the exercise.

## Next
Finish the table-driven tests exercise.

## Rebuild next
- The subtest naming pattern (rung 5)
- Why t.Parallel needs a copied loop variable: debt
`

describe('parseMission', () => {
  it('reads every section of the mission template', () => {
    expect(parseMission(mission)).toEqual({
      topic: 'Go testing',
      why: 'Take payments tickets from report to merged fix on my own by March.',
      successLooksLike: [
        'Write table-driven tests for a handler',
        'Find a failing case with a debugger'
      ],
      constraints: ['Two evenings a week'],
      outOfScope: ['Fuzzing']
    })
  })
})

describe('parseNotes', () => {
  it('keeps free-form notes and pulls out the rebuild list', () => {
    expect(parseNotes(notes)).toEqual({
      sections: [
        { heading: 'Notes', body: 'Stopped halfway through lesson 3, before the exercise.' },
        { heading: 'Next', body: 'Finish the table-driven tests exercise.' }
      ],
      rebuildNext: [
        { text: 'The subtest naming pattern', reason: 'rung 5' },
        { text: 'Why t.Parallel needs a copied loop variable', reason: 'debt' }
      ]
    })
  })
})

describe('parseLearningRecord', () => {
  it('reads the title and first paragraph', () => {
    const record = parseLearningRecord(
      '0002-table-tests.md',
      '# Writes table-driven tests unaided\n\nBuilt one in exercise 2 at rung 1.\n\nMore detail.\n'
    )
    expect(record).toMatchObject({
      number: 2,
      title: 'Writes table-driven tests unaided',
      summary: 'Built one in exercise 2 at rung 1.',
      body: 'Built one in exercise 2 at rung 1.\n\nMore detail.',
      supersededBy: undefined
    })
  })

  it('reads supersession from frontmatter or a status line', () => {
    const fromFrontmatter = parseLearningRecord(
      '0001-a.md',
      '---\nStatus: superseded by LR-0004\n---\n# A\n\nText.\n'
    )
    const fromLine = parseLearningRecord(
      '0001-a.md',
      '# A\n\nStatus: superseded by LR-0007\n\nText.\n'
    )

    expect(fromFrontmatter?.supersededBy).toBe(4)
    expect(fromLine?.supersededBy).toBe(7)
    expect(fromLine?.summary).toBe('Text.')
  })

  it('reads the optional evidence and implications sections', () => {
    const record = parseLearningRecord(
      '0003-a.md',
      '# A\n\nText.\n\n## Evidence\nExercise 3, rung 2.\n\n## Implications\nSkip basics.\n'
    )
    expect(record?.evidence).toBe('Exercise 3, rung 2.')
    expect(record?.implications).toBe('Skip basics.')
  })

  it('ignores files that are not numbered records', () => {
    expect(parseLearningRecord('README.md', '# Readme')).toBeUndefined()
  })
})

describe('readTrackFiles', () => {
  it('reads a whole track from disk, records in number order', async () => {
    const track = await mkdtemp(join(tmpdir(), 'mnemosyne-track-'))
    await mkdir(join(track, 'learning-records'))
    await writeFile(join(track, 'MISSION.md'), mission)
    await writeFile(join(track, 'learning-records', '0002-b.md'), '# Second\n\nB.\n')
    await writeFile(join(track, 'learning-records', '0001-a.md'), '# First\n\nA.\n')
    await mkdir(join(track, 'lessons'))
    await writeFile(join(track, 'lessons', '0001-intro.html'), '<title>Intro</title>')
    await writeFile(join(track, 'lessons', 'draft.html'), '<title>Draft</title>')
    await mkdir(join(track, 'reference'))
    await writeFile(join(track, 'reference', 'commands.html'), '<title>Commands</title>')
    await writeFile(join(track, 'reference', 'glossary.html'), '<title>Glossary</title>')
    await mkdir(join(track, 'exercises', '0002-table-tests'), { recursive: true })
    await writeFile(join(track, 'exercises', '0002-table-tests', 'README.md'), '# Table tests\n')
    await mkdir(join(track, 'exercises', '0001-no-readme'), { recursive: true })
    await mkdir(join(track, 'exercises', 'scratch'), { recursive: true })

    const files = await readTrackFiles(track)
    await rm(track, { recursive: true, force: true })

    expect(files.mission?.topic).toBe('Go testing')
    expect(files.notes).toBeUndefined()
    expect(files.records.map((record) => record.title)).toEqual(['First', 'Second'])
    expect(files.lessons).toEqual([{ number: 1, file: '0001-intro.html', title: 'Intro' }])
    expect(files.references.map((document) => document.title)).toEqual(['Glossary', 'Commands'])
    expect(files.exercises.map((exercise) => exercise.folder)).toEqual(['0002-table-tests'])
  })
})

describe('parseExercise', () => {
  const readme = `# Table tests for the cart

Turn the red tests green by filling in \`Total\`.

## Habit
One test body, many cases.

## Run the tests

\`\`\`sh
go test ./...
\`\`\`
`

  it('reads the task, its sections and the one command that runs the tests', () => {
    expect(parseExercise('0002-table-tests', readme)).toEqual({
      number: 2,
      folder: '0002-table-tests',
      title: 'Table tests for the cart',
      readme: {
        intro: 'Turn the red tests green by filling in `Total`.',
        sections: [
          { heading: 'Habit', body: 'One test body, many cases.' },
          { heading: 'Run the tests', body: '```sh\ngo test ./...\n```' }
        ]
      },
      testCommand: 'go test ./...'
    })
  })

  it('names an exercise after its folder when the README has no title', () => {
    expect(parseExercise('0003-retry-loop', 'Fix the loop.').title).toBe('retry loop')
  })
})

describe('findTestCommand', () => {
  it('takes the first line of the first code block, without a prompt sign', () => {
    expect(findTestCommand('Run:\n\n```\n$ npm test -- cart\n```\n')).toBe('npm test -- cart')
  })

  it('falls back to inline code on a line about the tests', () => {
    expect(findTestCommand('Edit `cart.go`.\nRun the tests with `pytest -q`.')).toBe('pytest -q')
  })

  it('has no command when the README gives none', () => {
    expect(findTestCommand('Read the code and answer the questions.')).toBeUndefined()
  })
})
