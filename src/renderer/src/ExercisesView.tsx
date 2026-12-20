import type { Exercise } from '../../shared/track-files'

interface ExercisesViewProps {
  exercises: Exercise[]
  openFolder: string | undefined
  onOpen: (folder: string) => void
}

export function ExercisesView({ exercises, openFolder, onOpen }: ExercisesViewProps) {
  const newestFirst = [...exercises].reverse()
  const open = newestFirst.find((exercise) => exercise.folder === openFolder) ?? newestFirst[0]

  if (!open) return <p className="muted">No exercises yet. Claude sets one when practice fits.</p>

  return (
    <div className="pages">
      <ul className="record-list">
        {newestFirst.map((exercise) => (
          <li key={exercise.folder}>
            <button
              className="track"
              aria-current={exercise.folder === open.folder ? 'true' : undefined}
              onClick={() => onOpen(exercise.folder)}
            >
              <span className="muted">{String(exercise.number).padStart(4, '0')}</span>{' '}
              {exercise.title}
            </button>
          </li>
        ))}
      </ul>
      <section className="exercise" aria-label={open.title}>
        <h2>{open.title}</h2>
        <div className="test-command">
          {open.testCommand ? (
            <>
              <code>{open.testCommand}</code>
              <span className="muted">runs in exercises/{open.folder}</span>
            </>
          ) : (
            <span className="muted">This exercise's README doesn't name a test command.</span>
          )}
        </div>
        {open.readme.intro && <p className="notes">{open.readme.intro}</p>}
        {open.readme.sections.map((section) => (
          <section key={section.heading}>
            <h3>{section.heading}</h3>
            <p className="notes">{section.body}</p>
          </section>
        ))}
      </section>
    </div>
  )
}
