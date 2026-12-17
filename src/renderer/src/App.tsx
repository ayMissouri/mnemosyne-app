import { useEffect, useState } from 'react'
import type { Track } from '../../shared/tracks'
import { ChatPanel } from './ChatPanel'
import { ClaudeOnboarding } from './ClaudeOnboarding'
import { TrackScreen } from './TrackScreen'
import { Sidebar } from './Sidebar'

export function App() {
  const [track, setTrack] = useState<Track>()
  const [resumeShown, setResumeShown] = useState(0)

  useEffect(
    () =>
      window.mnemosyne.onShowResume((shown) => {
        setTrack(shown)
        setResumeShown((count) => count + 1)
      }),
    []
  )

  return (
    <div className="layout">
      <Sidebar selected={track} onSelect={setTrack} />
      <main>
        <ClaudeOnboarding />
        {track ? (
          <TrackScreen key={`${track.path}#${resumeShown}`} track={track} />
        ) : (
          <>
            <h1>Mnemosyne</h1>
            <p className="muted">Pick a track to see where you left off.</p>
          </>
        )}
      </main>
      <ChatPanel key={track?.repo ?? ''} track={track} />
    </div>
  )
}
