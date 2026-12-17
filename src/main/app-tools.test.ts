import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { appTools, updateResume } from './app-tools'

function screens(known: string[]) {
  const shown: string[] = []
  return {
    shown,
    showResume: async (track: string) => {
      if (!known.includes(track)) return false
      shown.push(track)
      return true
    }
  }
}

const repo = join('/work', 'shop')
const track = join(repo, '.mnemosyne', 'go-testing')

describe('updateResume', () => {
  it("shows the track's resume screen", async () => {
    const app = screens([track])
    const result = await updateResume(repo, 'go-testing', app)

    expect(app.shown).toEqual([track])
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

describe('appTools', () => {
  it('serves the tools from inside the app', () => {
    expect(appTools(repo, screens([]))).toMatchObject({ type: 'sdk', name: 'mnemosyne' })
  })
})
