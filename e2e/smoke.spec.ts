import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let userData: string

function launch(extraEnv: NodeJS.ProcessEnv = {}): Promise<ElectronApplication> {
  const executablePath = process.env['MNEMOSYNE_EXECUTABLE']
  return electron.launch({
    ...(executablePath ? { executablePath } : { args: ['.'] }),
    env: { ...process.env, MNEMOSYNE_USER_DATA: userData, ...extraEnv }
  })
}

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'mnemosyne-e2e-'))
})

test.afterEach(async () => {
  await rm(userData, { recursive: true, force: true })
})

test('signs in through Claude Code without handling credentials', async () => {
  const windows = process.platform === 'win32'
  const claude = join(userData, windows ? 'fake-claude.cmd' : 'fake-claude')
  const signedIn = join(userData, 'signed-in')
  const status = windows
    ? `@echo off\r\nif exist "%MNEMOSYNE_TEST_SIGNED_IN%" (echo {"loggedIn":true,"email":"hidden@example.com"}) else (echo {"loggedIn":false})\r\n`
    : `#!/bin/sh\nif [ -f "$MNEMOSYNE_TEST_SIGNED_IN" ]; then\n  printf '%s\\n' '{"loggedIn":true,"email":"hidden@example.com"}'\nelse\n  printf '%s\\n' '{"loggedIn":false}'\nfi\n`
  await writeFile(claude, status)
  if (!windows) await chmod(claude, 0o755)

  const app = await launch({
    MNEMOSYNE_CLAUDE: claude,
    MNEMOSYNE_TEST_SIGNED_IN: signedIn
  })
  const window = await app.firstWindow()
  await expect(window.getByRole('heading', { name: 'Connect Claude Code' })).toBeVisible()

  await app.evaluate((_electron, marker) => {
    const childProcess = process.getBuiltinModule('node:child_process')
    const { writeFileSync } = process.getBuiltinModule('node:fs') as typeof import('node:fs')
    const { EventEmitter } = process.getBuiltinModule('node:events') as typeof import('node:events')
    Object.defineProperty(childProcess, 'spawn', {
      value: () => {
        writeFileSync(marker, '')
        const child = Object.assign(new EventEmitter(), { unref: () => {} })
        process.nextTick(() => child.emit('spawn'))
        return child
      }
    })
  }, signedIn)

  await window.getByRole('button', { name: 'Sign in to Claude Code' }).click()
  await window.getByRole('button', { name: "I've signed in" }).click()
  await expect(window.getByText('Claude Code is ready.')).toBeVisible()
  await expect(window.getByRole('heading', { name: 'Connect Claude Code' })).toHaveCount(0)
  await app.close()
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
  await expect
    .poll(() => readFile(join(userData, 'settings.json'), 'utf8').catch(() => ''))
    .toContain('"dark"')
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

test('browses learning records and follows supersession', async () => {
  const track = join(userData, 'payments-service', '.mnemosyne', 'go-testing')
  const records = join(track, 'learning-records')
  await mkdir(records, { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(
    join(records, '0001-loop-variables.md'),
    '---\nStatus: superseded by LR-0002\n---\n# Thinks loop variables are shared\n\nOld view.\n'
  )
  await writeFile(
    join(records, '0002-loop-variables.md'),
    '# Knows Go 1.22 gives each iteration its own variable\n\nCorrected.\n'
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
  await window.getByRole('tab', { name: 'Learning records' }).click()

  const detail = window.getByRole('tabpanel').getByRole('heading', { level: 2 })
  await expect(detail).toHaveText('Knows Go 1.22 gives each iteration its own variable')

  await window.getByRole('button', { name: /Thinks loop variables are shared/ }).click()
  await expect(detail).toHaveText('Thinks loop variables are shared')
  await window.getByRole('button', { name: 'LR-0002', exact: true }).click()
  await expect(detail).toHaveText('Knows Go 1.22 gives each iteration its own variable')
  await app.close()
})

test('shows a lesson with its shared assets, isolated from the app', async () => {
  const track = join(userData, 'payments-service', '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'lessons'), { recursive: true })
  await mkdir(join(track, 'assets'))
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(join(track, 'assets', 'lesson.css'), 'h1 { color: rgb(200, 0, 0); }')
  await writeFile(
    join(track, 'assets', 'quiz.js'),
    `let reach = 'isolated'
     try { if (window.parent.mnemosyne || window.parent.document) reach = 'exposed' } catch {}
     document.getElementById('quiz').textContent = 'Quiz ready, ' + reach`
  )
  await writeFile(
    join(track, 'lessons', '0001-table-tests.html'),
    `<!doctype html><html><head><title>Table-driven tests</title>
     <link rel="stylesheet" href="../assets/lesson.css"></head>
     <body><h1>Table-driven tests</h1><p id="quiz"></p>
     <script src="../assets/quiz.js"></script></body></html>`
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
  await window.getByRole('tab', { name: 'Lessons' }).click()

  const lesson = window.frameLocator('iframe[title="Table-driven tests"]')
  await expect(lesson.getByRole('heading', { name: 'Table-driven tests' })).toHaveCSS(
    'color',
    'rgb(200, 0, 0)'
  )
  await expect(lesson.getByText('Quiz ready, isolated')).toBeVisible()
  await app.close()
})

test('browses reference documents and searches the whole track', async () => {
  const track = join(userData, 'payments-service', '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'reference'), { recursive: true })
  await mkdir(join(track, 'learning-records'))
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(
    join(track, 'reference', 'glossary.html'),
    '<title>Glossary</title><h1>Glossary</h1><dl><dt>Subtest</dt><dd>A named test inside a test.</dd></dl>'
  )
  await writeFile(
    join(track, 'learning-records', '0001-a.md'),
    '# Writes table-driven tests\n\nA.\n'
  )
  await writeFile(
    join(track, 'learning-records', '0002-b.md'),
    '# Names each subtest clearly\n\nUses t.Run with readable names.\n'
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

  await window.getByRole('tab', { name: 'Reference' }).click()
  await expect(
    window.frameLocator('iframe[title="Glossary"]').getByText('A named test inside a test.')
  ).toBeVisible()

  await window.getByRole('searchbox', { name: 'Search this track' }).fill('readable names')
  const results = window.getByRole('list', { name: 'Search results' })
  await expect(results.getByRole('button')).toHaveCount(1)
  await results.getByRole('button', { name: /Names each subtest clearly/ }).click()

  await expect(window.getByRole('tab', { name: 'Learning records' })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  await expect(window.getByRole('tabpanel').getByRole('heading', { level: 2 })).toHaveText(
    'Names each subtest clearly'
  )
  await app.close()
})

test('opens the repo and lesson code links in the chosen editor', async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'lessons'), { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  const inRepo = `vscode://file/${join(repo, 'refunds.go').replace(/\\/g, '/')}:42`
  await writeFile(
    join(track, 'lessons', '0001-refunds.html'),
    `<title>Refunds</title>
     <a href="${inRepo}">Open refunds.go</a>
     <a href="vscode://file/etc/passwd">Open something else</a>`
  )

  const app = await launch()
  await app.evaluate(({ dialog, shell }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
    const opened: string[] = []
    Object.assign(globalThis, { opened })
    shell.openExternal = async (url) => {
      opened.push(url)
    }
  }, repo)
  const openedUrls = () =>
    app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened)

  const window = await app.firstWindow()
  await window.getByLabel('Editor').selectOption('cursor')
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()

  await window.getByRole('button', { name: 'Open in editor' }).click()
  await expect.poll(openedUrls).toHaveLength(1)
  expect((await openedUrls())[0]).toMatch(/^cursor:\/\/file\/.*payments-service$/)

  await window.getByRole('tab', { name: 'Lessons' }).click()
  const lesson = window.frameLocator('iframe[title="Refunds"]')
  await lesson.getByRole('link', { name: 'Open something else' }).click()
  await lesson.getByRole('link', { name: 'Open refunds.go' }).click()
  await expect.poll(openedUrls).toHaveLength(2)
  expect((await openedUrls())[1]).toMatch(/^cursor:\/\/file\/.*payments-service\/refunds\.go:42$/)
  await app.close()
})

test('picks up new tracks and records written while the app is open', async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  await mkdir(join(repo, '.git'), { recursive: true })
  await mkdir(track, { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')

  const app = await launch()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()
  await window.getByRole('tab', { name: 'Learning records' }).click()
  await expect(window.getByText('No learning records yet')).toBeVisible()

  await mkdir(join(track, 'learning-records'))
  await writeFile(
    join(track, 'learning-records', '0001-table-tests.md'),
    '# Writes table-driven tests\n\nDone unaided.\n'
  )
  await expect(window.getByRole('tabpanel').getByRole('heading', { level: 2 })).toHaveText(
    'Writes table-driven tests'
  )

  await mkdir(join(repo, '.mnemosyne', 'debugging'))
  await writeFile(join(repo, '.mnemosyne', 'debugging', 'MISSION.md'), '# Mission: Debugging\n')
  await expect(window.getByRole('button', { name: 'debugging' })).toBeVisible()
  await app.close()
})

test('keeps the chat message and shows an error when Claude Code fails', async () => {
  const windows = process.platform === 'win32'
  const claude = join(userData, windows ? 'broken-claude.cmd' : 'broken-claude')
  await writeFile(claude, windows ? '@echo off\r\nexit /b 1\r\n' : '#!/bin/sh\nexit 1\n')
  if (!windows) await chmod(claude, 0o755)

  const app = await launch({ MNEMOSYNE_CLAUDE: claude })
  const window = await app.firstWindow()
  const chat = window.getByRole('complementary', { name: 'Chat' })

  await chat.getByRole('textbox', { name: 'Message' }).fill('What is a closure?')
  await chat.getByRole('textbox', { name: 'Message' }).press('Enter')

  await expect(chat.getByText('What is a closure?')).toBeVisible()
  await expect(chat.getByRole('alert')).toContainText('Lost the connection to Claude Code')
  await expect(chat.getByRole('textbox', { name: 'Message' })).toHaveValue('')
  await app.close()
})

test("brings a track's resume screen forward when Claude updates it", async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'lessons'), { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(join(track, 'NOTES.md'), '## Next\nWrite the first table test.\n')
  await writeFile(join(track, 'lessons', '0001-intro.html'), '<title>Intro</title><p>Hi</p>')

  const app = await launch()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()
  await window.getByRole('tab', { name: 'Lessons' }).click()

  await writeFile(join(track, 'NOTES.md'), '## Next\nRefactor the cart tests.\n')
  await app.evaluate(
    ({ BrowserWindow }, shown) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('screen:show-track', shown)
    },
    { track: { name: 'go-testing', path: track, repo } }
  )

  await expect(window.getByRole('tab', { name: 'Resume' })).toHaveAttribute('aria-selected', 'true')
  await expect(window.getByText('Refactor the cart tests.')).toBeVisible()
  await app.close()
})

test("shows Claude's question and sends the learner's answer back", async () => {
  const app = await launch()
  const window = await app.firstWindow()
  const chat = window.getByRole('complementary', { name: 'Chat' })
  await expect(chat.getByRole('textbox', { name: 'Message' })).toBeVisible()

  await app.evaluate(({ BrowserWindow, ipcMain }) => {
    const answers: unknown[] = []
    ipcMain.removeHandler('chat:answer')
    ipcMain.handle('chat:answer', (_event, id, text) => void answers.push({ id, text }))
    Object.assign(globalThis, { answers })
    BrowserWindow.getAllWindows()[0]?.webContents.send('chat:event', {
      event: { type: 'question', id: 'question-1', text: 'What do you want to build?' }
    })
  })

  await expect(chat.getByText('What do you want to build?')).toBeVisible()
  const box = chat.getByRole('textbox', { name: 'Message' })
  await expect(box).toHaveAttribute('placeholder', 'Answer Claude')
  await box.fill('A payments service')
  await box.press('Enter')

  await expect(chat.getByText('A payments service')).toBeVisible()
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { answers: unknown[] }).answers))
    .toEqual([{ id: 'question-1', text: 'A payments service' }])
  await app.close()
})

test('starts a new track from the sidebar through the chat', async () => {
  const repo = join(userData, 'payments-service')
  await mkdir(repo, { recursive: true })

  const app = await launch()
  await app.evaluate(({ dialog, ipcMain }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
    const sent: unknown[] = []
    ipcMain.removeHandler('chat:send')
    ipcMain.handle('chat:send', (_event, text, chatRepo) => {
      sent.push({ text, chatRepo })
      return { sent: true }
    })
    Object.assign(globalThis, { sent })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'New track' }).click()

  await expect(window.getByRole('heading', { level: 1 })).toHaveText(
    'New track in payments-service'
  )
  const box = window.getByRole('textbox', { name: 'Message' })
  await expect(box).toHaveAttribute('placeholder', 'What do you want to learn?')
  await box.fill('Testing in Go')
  await box.press('Enter')

  await expect(window.getByText('Testing in Go', { exact: true })).toBeVisible()
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { sent: unknown[] }).sent))
    .toEqual([
      {
        text: 'I want to start a new Mnemosyne track in this repo. What I want to learn: Testing in Go',
        chatRepo: repo
      }
    ])
  await app.close()
})

test('shows the shared profile that every track uses', async () => {
  const home = join(userData, 'home')
  const app = await launch({ HOME: home, USERPROFILE: home })
  const window = await app.firstWindow()

  await window.getByRole('button', { name: 'Your profile' }).click()
  await expect(
    window.getByText("No profile yet. Claude writes it during your first track's interview.")
  ).toBeVisible()

  await mkdir(join(home, '.mnemosyne'), { recursive: true })
  await writeFile(
    join(home, '.mnemosyne', 'PROFILE.md'),
    '# Profile\n\nDeveloper: on\n\n## Background\n- Role: junior developer\n'
  )
  await window.evaluate("window.dispatchEvent(new Event('focus'))")

  await expect(window.getByRole('heading', { name: 'Background' })).toBeVisible()
  await expect(window.getByText('- Role: junior developer')).toBeVisible()
  await app.close()
})

test('opens a lesson in the viewer when Claude shows it', async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'lessons'), { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(join(track, 'lessons', '0001-intro.html'), '<title>Intro</title><h1>Intro</h1>')
  await writeFile(
    join(track, 'lessons', '0002-tables.html'),
    '<title>Tables</title><h1>Tables</h1>'
  )

  const app = await launch()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await expect(window.getByRole('button', { name: 'go-testing' })).toBeVisible()

  await app.evaluate(
    ({ BrowserWindow }, shown) => {
      BrowserWindow.getAllWindows()[0]?.webContents.send('screen:show-track', shown)
    },
    { track: { name: 'go-testing', path: track, repo }, lesson: '0001-intro.html' }
  )

  await expect(window.getByRole('tab', { name: 'Lessons' })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  await expect(
    window.frameLocator('iframe[title="Intro"]').getByRole('heading', { name: 'Intro' })
  ).toBeVisible()
  await app.close()
})

test("picks up the repo's saved conversation and can stop a reply", async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  await mkdir(track, { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')

  const app = await launch()
  await app.evaluate(({ dialog, ipcMain }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
    const calls: string[] = []
    ipcMain.removeHandler('chat:history')
    ipcMain.handle('chat:history', () => ({
      lines: [
        { from: 'learner', text: 'What is a table test?' },
        { from: 'claude', text: 'A list of cases run through one test body.' }
      ],
      usage: { inputTokens: 18_400, outputTokens: 2100, costUsd: 0.12 }
    }))
    ipcMain.removeHandler('chat:send')
    ipcMain.handle('chat:send', () => {
      calls.push('send')
      return { sent: true }
    })
    ipcMain.removeHandler('chat:stop')
    ipcMain.handle('chat:stop', () => void calls.push('stop'))
    Object.assign(globalThis, { calls })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()

  const chat = window.getByRole('complementary', { name: 'Chat' })
  await expect(chat.getByText('A list of cases run through one test body.')).toBeVisible()
  await expect(chat.getByText('18k tokens in · 2.1k out · about $0.12 at API prices')).toBeVisible()

  await chat.getByRole('textbox', { name: 'Message' }).fill('Show me one')
  await chat.getByRole('textbox', { name: 'Message' }).press('Enter')
  await chat.getByRole('button', { name: 'Stop' }).click()

  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { calls: string[] }).calls))
    .toEqual(['send', 'stop'])
  await app.close()
})

test('offers to sign in again when Claude Code is signed out mid-chat', async () => {
  const app = await launch()
  await app.evaluate(({ ipcMain }) => {
    const calls: string[] = []
    ipcMain.removeHandler('claude:sign-in')
    ipcMain.handle('claude:sign-in', () => void calls.push('sign-in'))
    Object.assign(globalThis, { calls })
  })
  const window = await app.firstWindow()
  const chat = window.getByRole('complementary', { name: 'Chat' })
  await expect(chat.getByRole('textbox', { name: 'Message' })).toBeVisible()

  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.webContents.send('chat:event', {
      event: {
        type: 'error',
        problem: 'signed-out',
        message: "Claude Code isn't signed in any more. Sign in, then send your message again."
      }
    })
  })

  await expect(chat.getByRole('alert')).toContainText("isn't signed in any more")
  await chat.getByRole('button', { name: 'Sign in' }).click()
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { calls: string[] }).calls))
    .toEqual(['sign-in'])
  await app.close()
})

test('keeps one reply going at a time across repos', async () => {
  const shop = join(userData, 'shop')
  const blog = join(userData, 'blog')
  for (const repo of [shop, blog]) {
    await mkdir(join(repo, '.mnemosyne', 'basics'), { recursive: true })
    await writeFile(join(repo, '.mnemosyne', 'basics', 'MISSION.md'), '# Mission: Basics\n')
  }

  const app = await launch()
  await app.evaluate(
    ({ dialog, ipcMain }, folders) => {
      const queue = [...folders]
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [queue.shift() ?? ''] })
      ipcMain.removeHandler('chat:send')
      ipcMain.handle('chat:send', () => ({ sent: false, busyIn: folders[0] }))
    },
    [shop, blog]
  )
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'Open a repository' }).click()

  await app.evaluate(({ BrowserWindow }, repo) => {
    BrowserWindow.getAllWindows()[0]?.webContents.send('chat:event', {
      event: { type: 'busy', busy: true },
      repo
    })
  }, shop)
  await expect(window.getByText('Claude is replying…')).toBeVisible()

  await window.getByRole('button', { name: 'basics' }).last().click()
  const chat = window.getByRole('complementary', { name: 'Chat' })
  const box = chat.getByRole('textbox', { name: 'Message' })
  await box.fill('Hello blog')
  await box.press('Enter')

  await expect(chat.getByRole('alert')).toContainText('Claude is still replying in shop')
  await expect(box).toHaveValue('Hello blog')
  await app.close()
})

test("sends a lesson quiz's result to Claude as the learner's message", async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'lessons'), { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(
    join(track, 'lessons', '0001-closures.html'),
    `<title>Closures</title><h1>Closures</h1><button id="finish">Finish quiz</button>
<script>
document.getElementById('finish').addEventListener('click', () => {
  parent.postMessage({ type: 'mnemosyne:quiz-result', quiz: 'Closures', score: 3, total: 4, missed: ['Counter after two calls'] }, '*')
  parent.postMessage({ type: 'mnemosyne:quiz-result', quiz: 'Fake', score: 9, total: 4 }, '*')
})
</script>`
  )

  const app = await launch()
  await app.evaluate(({ dialog, ipcMain }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
    const sent: string[] = []
    ipcMain.removeHandler('chat:send')
    ipcMain.handle('chat:send', (_event, text) => {
      sent.push(text)
      return { sent: true }
    })
    Object.assign(globalThis, { sent })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()
  await window.getByRole('tab', { name: 'Lessons' }).click()
  await window
    .frameLocator('iframe[title="Closures"]')
    .getByRole('button', { name: 'Finish quiz' })
    .click()

  const message =
    'Quiz result from 0001-closures.html, "Closures": 3 of 4 correct. Missed: Counter after two calls.'
  const chat = window.getByRole('complementary', { name: 'Chat' })
  await expect(chat.getByText(message)).toBeVisible()
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { sent: string[] }).sent))
    .toEqual([message])
  await app.close()
})

test('shows the current exercise with its test command', async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  await mkdir(join(track, 'exercises', '0001-first-test'), { recursive: true })
  await mkdir(join(track, 'exercises', '0002-table-tests'), { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(join(track, 'exercises', '0001-first-test', 'README.md'), '# First test\n')
  await writeFile(
    join(track, 'exercises', '0002-table-tests', 'README.md'),
    '# Table tests\n\nFill in `Total`.\n\n## Run the tests\n\n```sh\ngo test ./...\n```\n'
  )

  const app = await launch()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()
  await window.getByRole('tab', { name: 'Practice' }).click()

  const exercise = window.getByRole('region', { name: 'Table tests' })
  await expect(exercise.getByRole('heading', { name: 'Table tests' })).toBeVisible()
  await expect(exercise.locator('.test-command code')).toHaveText('go test ./...')
  await expect(exercise.getByText('runs in exercises/0002-table-tests')).toBeVisible()

  await window.getByRole('button', { name: /First test/ }).click()
  await expect(
    window.getByText("This exercise's README doesn't name a test command.")
  ).toBeVisible()
  await app.close()
})

test("runs an exercise's tests once the learner allows the command", async () => {
  const repo = join(userData, 'payments-service')
  const track = join(repo, '.mnemosyne', 'go-testing')
  const windows = process.platform === 'win32'
  const failing = windows ? 'echo expected 3 got 2 & exit /b 1' : 'echo expected 3 got 2; exit 1'
  await mkdir(join(track, 'exercises', '0001-totals'), { recursive: true })
  await writeFile(join(track, 'MISSION.md'), '# Mission: Go testing\n')
  await writeFile(
    join(track, 'exercises', '0001-totals', 'README.md'),
    `# Totals\n\n\`\`\`sh\n${failing}\n\`\`\`\n`
  )

  const app = await launch()
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [folder] })
    const asked: string[] = []
    dialog.showMessageBox = (async (...args: unknown[]) => {
      const options = args.at(-1) as { message: string }
      asked.push(options.message)
      return { response: 1, checkboxChecked: false }
    }) as typeof dialog.showMessageBox
    Object.assign(globalThis, { asked })
  }, repo)
  const window = await app.firstWindow()
  await window.getByRole('button', { name: 'Open a repository' }).click()
  await window.getByRole('button', { name: 'go-testing' }).click()
  await window.getByRole('tab', { name: 'Practice' }).click()
  await window.getByRole('button', { name: 'Run tests' }).click()

  await expect(window.locator('.test-result.failed')).toContainText('Failing')
  await expect(window.locator('.test-output')).toContainText('expected 3 got 2')
  expect(await app.evaluate(() => (globalThis as unknown as { asked: string[] }).asked)).toEqual([
    "Run this exercise's tests?"
  ])
  await app.close()
})
