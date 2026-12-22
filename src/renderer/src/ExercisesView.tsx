import { useState } from 'react'
import type { TestRunResult } from '../../shared/practice'
import type { Exercise } from '../../shared/track-files'

const statusLabels = { passed: 'Passing', failed: 'Failing', 'timed-out': 'Timed out' }

interface ExercisesViewProps {
  track: string
  exercises: Exercise[]
  openFolder: string | undefined
  onOpen: (folder: string) => void
}

export function ExercisesView({ track, exercises, openFolder, onOpen }: ExercisesViewProps) {
  const [results, setResults] = useState<Record<string, TestRunResult>>({})
  const [running, setRunning] = useState<string>()
  const newestFirst = [...exercises].reverse()
  const open = newestFirst.find((exercise) => exercise.folder === openFolder) ?? newestFirst[0]

  if (!open) return <p className="muted">No exercises yet. Claude sets one when practice fits.</p>

  const result = results[open.folder]

  const run = async (folder: string) => {
    setRunning(folder)
    try {
      const outcome = await window.mnemosyne.runExerciseTests(track, folder)
      setResults((shown) => ({ ...shown, [folder]: outcome }))
    } catch {
      setResults((shown) => ({
        ...shown,
        [folder]: { ran: false, reason: 'Mnemosyne could not run the tests. Try again.' }
      }))
    } finally {
      setRunning(undefined)
    }
  }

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
              <button disabled={running !== undefined} onClick={() => void run(open.folder)}>
                {running === open.folder ? 'Running…' : 'Run tests'}
              </button>
            </>
          ) : (
            <span className="muted">This exercise's README doesn't name a test command.</span>
          )}
        </div>
        {result && !result.ran && (
          <p className="test-status" role="status">
            {result.reason}
          </p>
        )}
        {result?.ran && (
          <div className={`test-result ${result.run.status}`}>
            <p className="test-status" role="status">
              <strong>{statusLabels[result.run.status]}</strong>{' '}
              <span className="muted">
                {result.run.exitCode === null ? '' : `exit code ${result.run.exitCode}, `}
                {(result.run.durationMs / 1000).toFixed(1)}s
              </span>
            </p>
            <pre className="test-output">{result.run.output || 'No output.'}</pre>
          </div>
        )}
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
