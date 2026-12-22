import { useEffect, useState } from 'react'
import type { Track } from '../../shared/tracks'
import type { SearchResult, TrackView } from '../../shared/track-files'
import { ExercisesView } from './ExercisesView'
import { PageViewer } from './PageViewer'
import { RecordsView } from './RecordsView'
import { ResumeScreen } from './ResumeScreen'
import { SearchResults } from './SearchResults'

const tabs = ['Resume', 'Lessons', 'Practice', 'Reference', 'Learning records'] as const
type Tab = (typeof tabs)[number]

export function TrackScreen({ track, lesson }: { track: Track; lesson?: string }) {
  const [files, setFiles] = useState<TrackView>()
  const [error, setError] = useState<string>()
  const [version, setVersion] = useState(0)
  const [tab, setTab] = useState<Tab>(lesson ? 'Lessons' : 'Resume')
  const [openLesson, setOpenLesson] = useState(lesson)
  const [openExercise, setOpenExercise] = useState<string>()
  const [openReference, setOpenReference] = useState<string>()
  const [openRecord, setOpenRecord] = useState<number>()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<{ query: string; found: SearchResult[] }>()

  useEffect(() => {
    let current = true
    window.mnemosyne
      .getTrack(track.path)
      .then((loaded) => current && setFiles(loaded))
      .catch(() => current && setError('This track could not be read.'))
    return () => {
      current = false
    }
  }, [track.path, version])

  useEffect(() => window.mnemosyne.onTracksChanged(() => setVersion((v) => v + 1)), [])

  useEffect(() => {
    const words = query.trim()
    if (!words) return
    const timer = setTimeout(() => {
      window.mnemosyne.searchTrack(track.path, words).then((found) => {
        setResults({ query: words, found })
      })
    }, 200)
    return () => clearTimeout(timer)
  }, [query, track.path])

  if (error) return <p role="alert">{error}</p>
  if (!files) return null

  const searching = query.trim() !== ''

  function openResult(result: SearchResult) {
    setQuery('')
    if (result.kind === 'lesson') {
      setOpenLesson(result.file)
      setTab('Lessons')
    } else if (result.kind === 'reference') {
      setOpenReference(result.file)
      setTab('Reference')
    } else if (result.kind === 'record') {
      setOpenRecord(files?.records.find((record) => record.file === result.file)?.number)
      setTab('Learning records')
    } else {
      setTab('Resume')
    }
  }

  return (
    <article className="track-screen">
      <header className="track-header">
        <h1>{files.mission?.topic ?? track.name}</h1>
        <button onClick={() => window.mnemosyne.openInEditor(track.repo)}>Open in editor</button>
        <input
          type="search"
          aria-label="Search this track"
          placeholder="Search this track"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </header>

      {searching ? (
        <SearchResults
          query={query.trim()}
          results={results?.query === query.trim() ? results.found : undefined}
          onOpen={openResult}
        />
      ) : (
        <>
          <div className="tabs" role="tablist">
            {tabs.map((name) => (
              <button
                key={name}
                role="tab"
                aria-selected={tab === name}
                onClick={() => setTab(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div role="tabpanel" aria-label={tab}>
            {tab === 'Resume' && <ResumeScreen files={files} />}
            {tab === 'Lessons' && (
              <PageViewer
                pages={[...files.lessons].reverse().map((lesson) => ({
                  ...lesson,
                  label: String(lesson.number).padStart(4, '0')
                }))}
                folder="lessons"
                contentUrl={files.contentUrl}
                openFile={openLesson}
                onOpen={setOpenLesson}
                empty="No lessons yet. Each session adds one."
              />
            )}
            {tab === 'Practice' && (
              <ExercisesView
                track={track.path}
                exercises={files.exercises}
                openFolder={openExercise}
                onOpen={setOpenExercise}
              />
            )}
            {tab === 'Reference' && (
              <PageViewer
                pages={files.references}
                folder="reference"
                contentUrl={files.contentUrl}
                openFile={openReference}
                onOpen={setOpenReference}
                empty="No reference documents yet. The glossary starts with your first lesson."
              />
            )}
            {tab === 'Learning records' && (
              <RecordsView records={files.records} openNumber={openRecord} onOpen={setOpenRecord} />
            )}
          </div>
        </>
      )}
    </article>
  )
}
