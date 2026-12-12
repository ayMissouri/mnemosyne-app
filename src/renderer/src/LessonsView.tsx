import { useState } from 'react'
import type { Lesson } from '../../shared/track-files'

export function LessonsView({ lessons, contentUrl }: { lessons: Lesson[]; contentUrl: string }) {
  const [openFile, setOpenFile] = useState(lessons.at(-1)?.file)
  const open = lessons.find((lesson) => lesson.file === openFile)

  if (lessons.length === 0) {
    return <p className="muted">No lessons yet. Each session adds one.</p>
  }

  return (
    <div className="lessons">
      <ul className="record-list">
        {[...lessons].reverse().map((lesson) => (
          <li key={lesson.file}>
            <button
              className="track"
              aria-current={lesson.file === openFile ? 'true' : undefined}
              onClick={() => setOpenFile(lesson.file)}
            >
              <span className="muted">{String(lesson.number).padStart(4, '0')}</span> {lesson.title}
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <iframe
          className="lesson-frame"
          title={open.title}
          src={`${contentUrl}lessons/${encodeURIComponent(open.file)}`}
          sandbox="allow-scripts allow-popups"
        />
      )}
    </div>
  )
}
