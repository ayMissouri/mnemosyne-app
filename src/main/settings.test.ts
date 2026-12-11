import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readSettings, updateSettings } from './settings'

let directory: string
let file: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mnemosyne-settings-'))
  file = join(directory, 'nested', 'settings.json')
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

describe('readSettings', () => {
  it('returns the defaults when there is no file yet', async () => {
    expect(await readSettings(file)).toEqual({ theme: 'system' })
  })

  it('returns the defaults when the file is not valid', async () => {
    await updateSettings(file, {})
    await writeFile(file, '{ not json')
    expect(await readSettings(file)).toEqual({ theme: 'system' })

    await writeFile(file, JSON.stringify({ theme: 'purple' }))
    expect(await readSettings(file)).toEqual({ theme: 'system' })
  })
})

describe('updateSettings', () => {
  it('saves a change and reads it back', async () => {
    expect(await updateSettings(file, { theme: 'dark' })).toEqual({ theme: 'dark' })
    expect(await readSettings(file)).toEqual({ theme: 'dark' })
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ theme: 'dark' })
  })

  it('rejects unknown settings and invalid values without saving', async () => {
    await expect(updateSettings(file, { theme: 'purple' })).rejects.toThrow()
    await expect(updateSettings(file, { colour: 'red' })).rejects.toThrow()
    expect(await readSettings(file)).toEqual({ theme: 'system' })
  })
})
