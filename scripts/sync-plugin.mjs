import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { latestVersion } from './plugin-version.mjs'

const manifest = JSON.parse(await readFile('package.json', 'utf8'))
const { repository } = manifest.mnemosynePlugin

if (process.argv.includes('--latest')) {
  const refs = execFileSync('git', ['ls-remote', '--tags', '--refs', repository], {
    encoding: 'utf8'
  })
  const tags = refs.split('\n').map((line) => line.split('refs/tags/')[1])
  const latest = latestVersion(tags.filter(Boolean))
  if (!latest) throw new Error(`No releases found in ${repository}`)

  manifest.mnemosynePlugin.version = latest
  await writeFile('package.json', `${JSON.stringify(manifest, null, 2)}\n`)
}

const { version } = manifest.mnemosynePlugin
const checkout = await mkdtemp(join(tmpdir(), 'mnemosyne-plugin-'))

try {
  execFileSync('git', [
    'clone',
    '--quiet',
    '--depth',
    '1',
    '--branch',
    version,
    repository,
    checkout
  ])
  await rm('plugin', { recursive: true, force: true })
  for (const part of ['.claude-plugin/plugin.json', 'skills']) {
    await cp(join(checkout, part), join('plugin', part), { recursive: true })
  }
  console.log(`plugin/ now holds Mnemosyne ${version}`)
} finally {
  await rm(checkout, { recursive: true, force: true })
}
