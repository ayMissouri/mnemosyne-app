import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SearchResult, TrackFiles } from '../shared/track-files'
import { htmlText } from './html'

const context = 60
const maxResults = 50

export function snippetAround(text: string, query: string): string | undefined {
  const flat = text.replace(/\s+/g, ' ')
  const at = flat.toLowerCase().indexOf(query.toLowerCase())
  if (at === -1) return undefined

  const start = Math.max(0, at - context)
  const end = Math.min(flat.length, at + query.length + context)
  return `${start > 0 ? '…' : ''}${flat.slice(start, end).trim()}${end < flat.length ? '…' : ''}`
}

function plainMarkdown(markdown: string): string {
  return markdown
    .replace(/^#\s.*$/m, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*]\s+/gm, '')
    .replace(/\*\*/g, '')
}

async function readText(path: string): Promise<string> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return ''
  }
}

export async function searchTrack(
  trackPath: string,
  files: TrackFiles,
  query: string
): Promise<SearchResult[]> {
  const candidates: Promise<Omit<SearchResult, 'snippet'> & { text: string }>[] = [
    ...files.lessons.map(async (lesson) => ({
      kind: 'lesson' as const,
      file: lesson.file,
      title: lesson.title,
      text: htmlText(await readText(join(trackPath, 'lessons', lesson.file)))
    })),
    ...files.references.map(async (document) => ({
      kind: 'reference' as const,
      file: document.file,
      title: document.title,
      text: htmlText(await readText(join(trackPath, 'reference', document.file)))
    })),
    ...files.records.map(async (record) => ({
      kind: 'record' as const,
      file: record.file,
      title: record.title,
      text: [record.body, record.evidence, record.implications].join('\n')
    })),
    readText(join(trackPath, 'NOTES.md')).then((text) => ({
      kind: 'notes' as const,
      file: 'NOTES.md',
      title: 'Notes',
      text: plainMarkdown(text)
    })),
    readText(join(trackPath, 'MISSION.md')).then((text) => ({
      kind: 'mission' as const,
      file: 'MISSION.md',
      title: 'Mission',
      text: plainMarkdown(text)
    }))
  ]

  const results: SearchResult[] = []
  for (const { text, ...candidate } of await Promise.all(candidates)) {
    const inTitle = candidate.title.toLowerCase().includes(query.toLowerCase())
    const snippet = snippetAround(text, query) ?? (inTitle ? snippetAround(text, '') : undefined)
    if (snippet !== undefined) results.push({ ...candidate, snippet })
  }
  return results.slice(0, maxResults)
}
