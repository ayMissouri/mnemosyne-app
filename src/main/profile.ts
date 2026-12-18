import { readFile } from 'node:fs/promises'
import type { Profile } from '../shared/profile'
import { parseDocument } from './markdown'

export async function readProfile(file: string): Promise<Profile | undefined> {
  try {
    const { intro, sections } = parseDocument(await readFile(file, 'utf8'))
    return { intro, sections }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
    throw error
  }
}
