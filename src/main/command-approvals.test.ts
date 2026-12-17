import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { approveCommand, approvedCommands } from './command-approvals'

let directory: string
let file: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mnemosyne-commands-'))
  file = join(directory, 'commands.json')
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

it('remembers approved commands for each repo once', async () => {
  await approveCommand(file, '/work/shop', 'go test ./...')
  await approveCommand(file, '/work/shop', 'go test ./...')
  await approveCommand(file, '/work/blog', 'npm test')

  expect(await approvedCommands(file, '/work/shop')).toEqual(['go test ./...'])
  expect(await approvedCommands(file, '/work/blog')).toEqual(['npm test'])
  expect(await approvedCommands(file, '/work/other')).toEqual([])
})

it('starts again from nothing when the file is damaged', async () => {
  await writeFile(file, '{"/work/shop": "go test"}')

  expect(await approvedCommands(file, '/work/shop')).toEqual([])
})
