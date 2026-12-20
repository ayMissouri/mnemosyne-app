import { useEffect, useRef } from 'react'
import { quizMessage, readQuizResult } from '../../shared/quiz'

export interface Page {
  file: string
  title: string
  label?: string
}

interface PageViewerProps {
  pages: Page[]
  folder: 'lessons' | 'reference'
  contentUrl: string
  openFile: string | undefined
  onOpen: (file: string) => void
  empty: string
}

export function PageViewer({
  pages,
  folder,
  contentUrl,
  openFile,
  onOpen,
  empty
}: PageViewerProps) {
  const open = pages.find((page) => page.file === openFile) ?? pages[0]
  const frame = useRef<HTMLIFrameElement>(null)
  const openLesson = folder === 'lessons' ? open?.file : undefined

  useEffect(() => {
    if (!openLesson) return
    const listen = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow) return
      const result = readQuizResult(event.data)
      if (!result) return
      window.dispatchEvent(
        new CustomEvent('mnemosyne-quiz', { detail: quizMessage(result, openLesson) })
      )
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [openLesson])

  if (!open) return <p className="muted">{empty}</p>

  return (
    <div className="pages">
      <ul className="record-list">
        {pages.map((page) => (
          <li key={page.file}>
            <button
              className="track"
              aria-current={page.file === open.file ? 'true' : undefined}
              onClick={() => onOpen(page.file)}
            >
              {page.label && <span className="muted">{page.label}</span>} {page.title}
            </button>
          </li>
        ))}
      </ul>
      <iframe
        ref={frame}
        className="page-frame"
        title={open.title}
        src={`${contentUrl}${folder}/${encodeURIComponent(open.file)}`}
        sandbox="allow-scripts allow-popups"
      />
    </div>
  )
}
