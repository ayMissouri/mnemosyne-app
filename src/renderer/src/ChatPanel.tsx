import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import type { ChatEvent, SessionUsage } from '../../shared/chat'
import { applyChatEvent, type ChatLine } from './chat-lines'
import { folderName } from './Sidebar'
import { problemText } from './problem-text'
import { usageText } from './usage-text'

export function startTrackMessage(learnerWants: string): string {
  return `I want to start a new Mnemosyne track in this repo. What I want to learn: ${learnerWants}`
}

export function ChatPanel({ repo, startingTrack }: { repo?: string; startingTrack: boolean }) {
  const [lines, setLines] = useState<ChatLine[]>([])
  const [draft, setDraft] = useState('')
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState<Extract<ChatEvent, { type: 'error' }>>()
  const [question, setQuestion] = useState<string>()
  const [usage, setUsage] = useState<SessionUsage>()
  const [quizzes, setQuizzes] = useState(0)
  const end = useRef<HTMLLIElement>(null)

  useEffect(
    () =>
      window.mnemosyne.onChatEvent((event, from) => {
        if (from !== repo) return
        if (event.type === 'busy') {
          setWaiting(event.busy)
          return
        }
        setLines((current) => applyChatEvent(current, event))
        if (event.type === 'error') setError(event)
        if (event.type === 'question') setQuestion(event.id)
        if (event.type === 'usage') {
          setUsage(event.usage)
          return
        }
        if (event.type === 'error' || event.type === 'reply-end') setQuestion(undefined)
        if (event.type !== 'text') setWaiting(false)
      }),
    [repo]
  )

  useEffect(() => {
    if (!repo) return
    let current = true
    window.mnemosyne.chatHistory(repo).then((saved) => {
      if (!current) return
      setLines((shown) => (shown.length > 0 ? shown : saved.lines))
      setUsage((shown) => shown ?? saved.usage)
      if (saved.busy) setWaiting(true)
    })
    return () => {
      current = false
    }
  }, [repo])

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [lines])

  const submit = async (text: string) => {
    setDraft('')
    setError(undefined)
    setWaiting(true)
    setLines((current) => [...current, { from: 'learner', text }])
    try {
      if (question) {
        setQuestion(undefined)
        await window.mnemosyne.answerQuestion(question, text)
        return
      }
      const message = startingTrack && lines.length === 0 ? startTrackMessage(text) : text
      const result = await window.mnemosyne.sendChat(message, repo)
      if (!result.sent) {
        setLines((current) => current.slice(0, -1))
        setDraft(text)
        setWaiting(false)
        setError({
          type: 'error',
          problem: 'busy',
          message: `Claude is still replying in ${result.busyIn ? folderName(result.busyIn) : 'another chat'}. Let it finish, or open that track and press Stop, then send this again.`
        })
      }
    } catch {
      setError({
        type: 'error',
        problem: 'lost',
        message: 'Mnemosyne could not reach Claude Code. Try again.'
      })
      setWaiting(false)
    }
  }

  const send = (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim()
    if (text && !waiting) void submit(text)
  }

  const submitLatest = useRef(submit)
  useEffect(() => {
    submitLatest.current = submit
  })
  const pendingQuiz = useRef<string[]>([])

  useEffect(() => {
    const queue = (event: Event) => {
      pendingQuiz.current.push((event as CustomEvent<string>).detail)
      setQuizzes((count) => count + 1)
    }
    window.addEventListener('mnemosyne-quiz', queue)
    return () => window.removeEventListener('mnemosyne-quiz', queue)
  }, [])

  useEffect(() => {
    if (waiting || question) return
    const next = pendingQuiz.current.shift()
    if (next) void submitLatest.current(next)
  }, [quizzes, waiting, question])

  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  const startOver = async () => {
    await window.mnemosyne.resetChat(repo)
    setLines([])
    setUsage(undefined)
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
      {usage && (
        <p
          className="chat-usage muted"
          title="Claude Code's running total for this conversation. On a Claude plan it counts toward your plan's usage limits instead of being charged."
        >
          {usageText(usage)}
        </p>
      )}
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
        <div className="chat-error" role="alert">
          <p>{problemText(error)}</p>
          {error.problem === 'signed-out' && (
            <button onClick={() => void window.mnemosyne.signInToClaude()}>Sign in</button>
          )}
        </div>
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
