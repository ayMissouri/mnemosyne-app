import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let userData: string

function launch(): Promise<ElectronApplication> {
  return electron.launch({
    args: ['.'],
    env: { ...process.env, MNEMOSYNE_USER_DATA: userData }
  })
}

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'mnemosyne-e2e-'))
})

test.afterEach(async () => {
  await rm(userData, { recursive: true, force: true })
})

test('opens the Mnemosyne window', async () => {
  const app = await launch()
  const window = await app.firstWindow()

  await expect(window).toHaveTitle('Mnemosyne')
  await expect(window.getByRole('heading', { name: 'Mnemosyne' })).toBeVisible()

  await app.close()
})

test('remembers the theme after a restart', async () => {
  const first = await launch()
  await (await first.firstWindow()).getByLabel('Theme').selectOption('dark')
  await first.close()

  const second = await launch()
  await expect((await second.firstWindow()).getByLabel('Theme')).toHaveValue('dark')
  await second.close()
})

test('opens a repository and lists its tracks', async () => {
  const repo = join(userData, 'payments-service')
  await mkdir(join(repo, '.mnemosyne', 'go-testing'), { recursive: true })
  await writeFile(join(repo, '.mnemosyne', 'go-testing', 'MISSION.md'), '# Mission\n')

  const first = await launch()
  await first.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, repo)
  const window = await first.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  const group = window.getByRole('region', { name: 'payments-service' })
  await expect(group.getByRole('listitem')).toHaveText('go-testing')
  await first.close()

  const second = await launch()
  const reopened = (await second.firstWindow()).getByRole('region', { name: 'payments-service' })
  await expect(reopened.getByRole('listitem')).toHaveText('go-testing')
  await second.close()
})

test('shows where you left off in a track', async () => {
  const track = join(userData, 'payments-service', '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'learning-records'), { recursive: true })
  await writeFile(
    join(track, 'MISSION.md'),
    '# Mission: Go testing\n\n## Why\nFix payments bugs on my own.\n'
  )
  await writeFile(join(track, 'NOTES.md'), '## Next\nFinish the table tests exercise.\n')
  await writeFile(
    join(track, 'learning-records', '0001-table-tests.md'),
    '# Writes table-driven tests\n\nDone unaided.\n'
  )

  const app = await launch()
  await app.evaluate(
    ({ dialog }, folder) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
    },
    join(userData, 'payments-service')
  )
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()

  await expect(window.getByRole('heading', { level: 1 })).toHaveText('Go testing')
  await expect(window.getByText('Fix payments bugs on my own.')).toBeVisible()
  await expect(window.getByText('Finish the table tests exercise.')).toBeVisible()
  await expect(window.getByText('Writes table-driven tests')).toBeVisible()
  await app.close()
})
