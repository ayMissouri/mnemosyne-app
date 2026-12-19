import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { appTools, askLearner, showLesson, updateResume } from './app-tools'

function screens(known: string[], lessons: string[] = []) {
  const shown: { track: string; lesson?: string }[] = []
  return {
    shown,
    showTrack: async (track: string, lesson?: string) => {
      if (!known.includes(track)) return 'no-track' as const
      if (lesson !== undefined && !lessons.includes(lesson)) return 'no-lesson' as const
      shown.push(lesson === undefined ? { track } : { track, lesson })
      return 'shown' as const
    }
  }
}

const repo = join('/work', 'shop')
const track = join(repo, '.mnemosyne', 'go-testing')

describe('updateResume', () => {
  it("shows the track's resume screen", async () => {
    const app = screens([track])
    const result = await updateResume(repo, 'go-testing', app)

    expect(app.shown).toEqual([{ track }])
    expect(result.isError).toBeUndefined()
    expect(result.content[0]?.text).toContain('in front of the learner')
  })

  it('reports a track that does not exist yet', async () => {
    const result = await updateResume(repo, 'rust-basics', screens([track]))
    expect(result.isError).toBe(true)
  })

  it('only takes a folder name inside .mnemosyne', async () => {
    const app = screens([track])
    for (const name of ['..', '../other', 'go-testing/../../x', '']) {
      expect((await updateResume(repo, name, app)).isError).toBe(true)
    }
    expect(app.shown).toEqual([])
  })

  it('needs an open track', async () => {
    expect((await updateResume(undefined, 'go-testing', screens([track]))).isError).toBe(true)
  })
})

describe('showLesson', () => {
  it('opens the lesson in the viewer', async () => {
    const app = screens([track], ['0003-closures.html'])
    const result = await showLesson(repo, 'go-testing', '0003-closures.html', app)

    expect(app.shown).toEqual([{ track, lesson: '0003-closures.html' }])
    expect(result.isError).toBeUndefined()
  })

  it('reports a missing track or lesson', async () => {
    const app = screens([track], ['0003-closures.html'])
    const noTrack = await showLesson(repo, 'rust', '0003-closures.html', app)
    const noLesson = await showLesson(repo, 'go-testing', '0009-maps.html', app)

    expect(noTrack.content[0]?.text).toContain('no track called rust')
    expect(noLesson.content[0]?.text).toContain('no lesson called 0009-maps.html')
  })

  it('only takes a lesson file name', async () => {
    const app = screens([track], ['0003-closures.html'])
    for (const lesson of ['../MISSION.md', '../../x.html', 'notes.md', '.html', 'a/b.html']) {
      expect((await showLesson(repo, 'go-testing', lesson, app)).isError).toBe(true)
    }
    expect((await showLesson(undefined, 'go-testing', '0003-closures.html', app)).isError).toBe(
      true
    )
    expect(app.shown).toEqual([])
  })
})

describe('askLearner', () => {
  it("returns the learner's answer to Claude", async () => {
    const result = await askLearner('What do you want to build?', async () => 'A shop')
    expect(result).toEqual({ content: [{ type: 'text', text: 'A shop' }] })
  })

  it('tells Claude when the learner never answered', async () => {
    const result = await askLearner('Still there?', async () => undefined)
    expect(result.isError).toBe(true)
  })
})

describe('appTools', () => {
  it('serves the tools from inside the app', () => {
    expect(appTools(repo, screens([]), async () => '')).toMatchObject({
      type: 'sdk',
      name: 'mnemosyne'
    })
  })
})
