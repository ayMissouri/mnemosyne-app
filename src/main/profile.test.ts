import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { readProfile } from './profile'

let directory: string

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'mnemosyne-profile-'))
})

afterEach(async () => {
  await rm(directory, { recursive: true, force: true })
})

it('reads the shared profile into its sections', async () => {
  const file = join(directory, 'PROFILE.md')
  await writeFile(
    file,
    '# Profile\n\nDeveloper: on\n\n## Background\n- Role: junior developer\n\n## How they learn\n- Session length: 45 minutes\n'
  )

  expect(await readProfile(file)).toEqual({
    intro: 'Developer: on',
    sections: [
      { heading: 'Background', body: '- Role: junior developer' },
      { heading: 'How they learn', body: '- Session length: 45 minutes' }
    ]
  })
})

it('has no profile before the first interview', async () => {
  expect(await readProfile(join(directory, 'PROFILE.md'))).toBeUndefined()
})
