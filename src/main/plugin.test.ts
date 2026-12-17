import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('pinned plugin', () => {
  it('holds the Mnemosyne skill that chats load', async () => {
    const manifest = JSON.parse(
      await readFile(join('plugin', '.claude-plugin', 'plugin.json'), 'utf8')
    )
    const skill = await readFile(join('plugin', 'skills', 'mnemosyne', 'SKILL.md'), 'utf8')

    expect(manifest.name).toBe('mnemosyne')
    expect(skill).toMatch(/^---\nname: mnemosyne\n/)
  })
})
