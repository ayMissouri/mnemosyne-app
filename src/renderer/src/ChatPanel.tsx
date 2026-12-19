import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { applyChatEvent, type ChatLine } from './chat-lines'

export function startTrackMessage(learnerWants: string): string {
  return `I want to start a new Mnemosyne track in this repo. What I want to learn: ${learnerWants}`
}

export function ChatPanel({ repo, startingTrack }: { repo?: string; startingTrack: boolean }) {
  const [lines, setLines] = useState<ChatLine[]>([])
  const [draft, setDraft] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState<string>()
  const [question, setQuestion] = useState<string>()
  const end = useRef<HTMLLIElement>(null)

  useEffect(
    () =>
      window.mnemosyne.onChatEvent((event) => {
        setLines((current) => applyChatEvent(current, event))
        if (event.type === 'error') setError(event.message)
        if (event.type === 'question') setQuestion(event.id)
        if (event.type === 'error' || event.type === 'reply-end') setQuestion(undefined)
        if (event.type !== 'text') setWaiting(false)
      }),
    []
  )

  useEffect(() => () => void window.mnemosyne.closeChat(), [])

  useEffect(() => {
    if (!repo) return
    let current = true
    window.mnemosyne.chatHistory(repo).then((saved) => {
      if (current) setLines((shown) => (shown.length > 0 ? shown : saved))
    })
    return () => {
      current = false
    }
  }, [repo])

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [lines])

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (!text || waiting) return

    setDraft('')
    setError(undefined)
    setWaiting(true)
    setLines((current) => [...current, { from: 'learner', text }])
    try {
      if (question) {
        setQuestion(undefined)
        await window.mnemosyne.answerQuestion(question, text)
      } else {
        const message = startingTrack && lines.length === 0 ? startTrackMessage(text) : text
        await window.mnemosyne.sendChat(message, repo)
      }
    } catch {
      setError('Mnemosyne could not reach Claude Code. Try again.')
      setWaiting(false)
    }
  }

  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  const startOver = async () => {
    await window.mnemosyne.resetChat(repo)
    setLines([])
    setError(undefined)
    setQuestion(undefined)
    setWaiting(false)
  }

  return (
    <aside className="chat" aria-label="Chat">
      <header className="chat-header">
        <h2>Chat</h2>
        <button onClick={startOver} disabled={lines.length === 0}>
          New chat
        </button>
      </header>
      <ol className="chat-lines" aria-label="Conversation">
        {lines.length === 0 && (
          <li className="muted">
            {startingTrack
              ? 'What do you want to learn? Describe it in your own words.'
              : "Ask anything about what you're learning."}
          </li>
        )}
        {lines.map((line, index) => (
          <li key={index} className={`chat-line ${line.from}${line.question ? ' question' : ''}`}>
            {line.text}
          </li>
        ))}
        {waiting && lines.at(-1)?.from === 'learner' && (
          <li className="chat-line claude muted">Thinking…</li>
        )}
        <li ref={end} aria-hidden="true" />
      </ol>
      {error && (
        <p className="chat-error" role="alert">
          {error}
        </p>
      )}
      <form className="chat-form" onSubmit={send}>
        <textarea
          aria-label="Message"
          placeholder={
            question
              ? 'Answer Claude'
              : startingTrack && lines.length === 0
                ? 'What do you want to learn?'
                : 'Message Claude'
          }
          value={draft}
          maxLength={10_000}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={sendOnEnter}
        />
        {waiting && !question ? (
          <button type="button" onClick={() => void window.mnemosyne.stopChat()}>
            Stop
          </button>
        ) : (
          <button disabled={!draft.trim()}>Send</button>
        )}
      </form>
    </aside>
  )
}
