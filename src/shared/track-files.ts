export interface Mission {
  topic: string
  why: string
  successLooksLike: string[]
  constraints: string[]
  outOfScope: string[]
}

export interface RebuildItem {
  text: string
  reason: 'rung 5' | 'debt' | 'unknown'
}

export interface Notes {
  sections: { heading: string; body: string }[]
  rebuildNext: RebuildItem[]
}

export interface LearningRecord {
  number: number
  file: string
  title: string
  summary: string
  body: string
  supersededBy: number | undefined
  evidence: string
  implications: string
}

export interface Lesson {
  number: number
  file: string
  title: string
}

export interface Exercise {
  number: number
  folder: string
  title: string
  readme: { intro: string; sections: { heading: string; body: string }[] }
  testCommand: string | undefined
}

export interface ReferenceDocument {
  file: string
  title: string
}

export interface SearchResult {
  kind: 'lesson' | 'reference' | 'record' | 'notes' | 'mission'
  file: string
  title: string
  snippet: string
}

export interface TrackFiles {
  mission: Mission | undefined
  notes: Notes | undefined
  records: LearningRecord[]
  lessons: Lesson[]
  references: ReferenceDocument[]
  exercises: Exercise[]
}

export interface TrackView extends TrackFiles {
  contentUrl: string
}
