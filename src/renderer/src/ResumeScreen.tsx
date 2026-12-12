import { useEffect, useState } from 'react'
import type { Track } from '../../shared/tracks'
import type { TrackFiles } from '../../shared/track-files'

function List({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

export function ResumeScreen({ track }: { track: Track }) {
  const [files, setFiles] = useState<TrackFiles>()
  const [error, setError] = useState<string>()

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

  const { mission, notes, records } = files
  const known = records.filter((record) => record.supersededBy === undefined)

  return (
    <article className="resume">
      <h1>{mission?.topic ?? track.name}</h1>

      {mission?.why && <p className="why">{mission.why}</p>}

      {mission && mission.successLooksLike.length > 0 && (
        <section>
          <h2>Success looks like</h2>
          <List items={mission.successLooksLike} />
        </section>
      )}

      <section>
        <h2>Where you are</h2>
        {notes && notes.sections.length > 0 ? (
          notes.sections.map((section) => (
            <div key={section.heading}>
              <h3>{section.heading}</h3>
              <p className="notes">{section.body}</p>
            </div>
          ))
        ) : (
          <p className="muted">No notes yet. They appear after the first session.</p>
        )}
      </section>

      {notes && notes.rebuildNext.length > 0 && (
        <section>
          <h2>Rebuild next</h2>
          <List items={notes.rebuildNext.map((item) => item.text)} />
        </section>
      )}

      <section>
        <h2>What you know</h2>
        {known.length > 0 ? (
          <List items={known.map((record) => record.title)} />
        ) : (
          <p className="muted">No learning records yet.</p>
        )}
      </section>
    </article>
  )
}
