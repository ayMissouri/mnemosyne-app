import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  LearningRecord,
  Lesson,
  Mission,
  Notes,
  RebuildItem,
  ReferenceDocument,
  TrackFiles
} from '../shared/track-files'
import { htmlTitle } from './html'
import { findSection, listItems, parseDocument } from './markdown'

async function readText(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return undefined
  }
}

export function parseMission(markdown: string): Mission {
  const document = parseDocument(markdown)
  return {
    topic: document.title?.replace(/^Mission:\s*/i, '') ?? 'Untitled mission',
    why: findSection(document, 'Why'),
    successLooksLike: listItems(findSection(document, 'Success looks like')),
    constraints: listItems(findSection(document, 'Constraints')),
    outOfScope: listItems(findSection(document, 'Out of scope'))
  }
}

function rebuildItem(text: string): RebuildItem {
  const marker = /\s*[([]?(rung 5|debt)[)\]]?\s*$/i.exec(text)
  if (!marker?.[1]) return { text, reason: 'unknown' }
  return {
    text: text.slice(0, marker.index).replace(/[\s:–-]+$/, ''),
    reason: marker[1].toLowerCase() as RebuildItem['reason']
  }
}

export function parseNotes(markdown: string): Notes {
  const { intro, sections } = parseDocument(markdown)
  const rebuild = sections.find((section) => /rebuild next/i.test(section.heading))
  const others = sections.filter((section) => section !== rebuild)

  return {
    sections: intro ? [{ heading: 'Notes', body: intro }, ...others] : others,
    rebuildNext: rebuild ? listItems(rebuild.body).map(rebuildItem) : []
  }
}

export function parseLearningRecord(file: string, markdown: string): LearningRecord | undefined {
  const number = /^(\d{4})-/.exec(file)?.[1]
  if (!number) return undefined

  const document = parseDocument(markdown)
  const status = document.frontmatter['status'] ?? /^status:\s*(.*)$/im.exec(document.intro)?.[1]
  const supersededBy = /superseded by LR-(\d+)/i.exec(status ?? '')?.[1]
  const body = document.intro
    .split('\n')
    .filter((line) => !/^status:/i.test(line))
    .join('\n')
    .trim()

  return {
    number: Number(number),
    file,
    title: document.title ?? file,
    summary: body.split(/\n\s*\n/)[0] ?? '',
    body,
    supersededBy: supersededBy ? Number(supersededBy) : undefined,
    evidence: findSection(document, 'Evidence'),
    implications: findSection(document, 'Implications')
  }
}

async function readLessons(trackPath: string): Promise<Lesson[]> {
  const folder = join(trackPath, 'lessons')
  let files: string[]
  try {
    files = (await readdir(folder)).filter((file) => /^\d{4}-.*\.html$/.test(file))
  } catch {
    return []
  }

  const lessons = await Promise.all(
    files.map(async (file) => ({
      number: Number(file.slice(0, 4)),
      file,
      title: htmlTitle((await readText(join(folder, file))) ?? '', file)
    }))
  )
  return lessons.sort((a, b) => a.number - b.number)
}

async function readReferences(trackPath: string): Promise<ReferenceDocument[]> {
  const folder = join(trackPath, 'reference')
  let files: string[]
  try {
    files = (await readdir(folder)).filter((file) => file.endsWith('.html'))
  } catch {
    return []
  }

  const documents = await Promise.all(
    files.map(async (file) => ({
      file,
      title: htmlTitle((await readText(join(folder, file))) ?? '', file)
    }))
  )
  const isGlossary = (document: ReferenceDocument) => /glossary/i.test(document.file)
  return documents.sort(
    (a, b) => Number(isGlossary(b)) - Number(isGlossary(a)) || a.title.localeCompare(b.title)
  )
}

async function readLearningRecords(trackPath: string): Promise<LearningRecord[]> {
  const folder = join(trackPath, 'learning-records')
  let files: string[]
  try {
    files = (await readdir(folder)).filter((file) => file.endsWith('.md'))
  } catch {
    return []
  }

  const records = await Promise.all(
    files.map(async (file) => parseLearningRecord(file, (await readText(join(folder, file))) ?? ''))
  )
  return records
    .filter((record): record is LearningRecord => record !== undefined)
    .sort((a, b) => a.number - b.number)
}

export async function readTrackFiles(trackPath: string): Promise<TrackFiles> {
  const [mission, notes, records, lessons, references] = await Promise.all([
    readText(join(trackPath, 'MISSION.md')),
    readText(join(trackPath, 'NOTES.md')),
    readLearningRecords(trackPath),
    readLessons(trackPath),
    readReferences(trackPath)
  ])

  return {
    mission: mission === undefined ? undefined : parseMission(mission),
    notes: notes === undefined ? undefined : parseNotes(notes),
    records,
    lessons,
    references
  }
}
