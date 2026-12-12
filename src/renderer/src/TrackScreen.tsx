import { useEffect, useState } from 'react'
import type { Track } from '../../shared/tracks'
import type { TrackView } from '../../shared/track-files'
import { LessonsView } from './LessonsView'
import { RecordsView } from './RecordsView'
import { ResumeScreen } from './ResumeScreen'

const tabs = ['Resume', 'Lessons', 'Learning records'] as const
type Tab = (typeof tabs)[number]

export function TrackScreen({ track }: { track: Track }) {
  const [files, setFiles] = useState<TrackView>()
  const [error, setError] = useState<string>()
  const [tab, setTab] = useState<Tab>('Resume')

  useEffect(() => {
    let current = true
    window.mnemosyne
      .getTrack(track.path)
      .then((loaded) => current && setFiles(loaded))
      .catch(() => current && setError('This track could not be read.'))
    return () => {
      current = false
    }
  }, [track.path])

  if (error) return <p role="alert">{error}</p>
  if (!files) return null

  return (
    <article className="track-screen">
      <h1>{files.mission?.topic ?? track.name}</h1>
      <div className="tabs" role="tablist">
        {tabs.map((name) => (
          <button key={name} role="tab" aria-selected={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tab}>
        {tab === 'Resume' && <ResumeScreen files={files} />}
        {tab === 'Lessons' && <LessonsView lessons={files.lessons} contentUrl={files.contentUrl} />}
        {tab === 'Learning records' && <RecordsView records={files.records} />}
      </div>
    </article>
  )
}
