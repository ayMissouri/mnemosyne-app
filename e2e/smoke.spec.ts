import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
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

test('opens a repository and remembers it', async () => {
  const repo = join(userData, 'payments-service')
  await mkdir(repo)

  const first = await launch()
  await first.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, repo)
  const window = await first.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await expect(window.getByRole('listitem')).toHaveText('payments-service')
  await first.close()

  const second = await launch()
  await expect((await second.firstWindow()).getByRole('listitem')).toHaveText('payments-service')
  await second.close()
})
