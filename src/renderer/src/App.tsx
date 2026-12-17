import { useState } from 'react'
import type { Track } from '../../shared/tracks'
import { ChatPanel } from './ChatPanel'
import { ClaudeOnboarding } from './ClaudeOnboarding'
import { TrackScreen } from './TrackScreen'
import { Sidebar } from './Sidebar'

export function App() {
  const [track, setTrack] = useState<Track>()

  return (
    <div className="layout">
      <Sidebar selected={track} onSelect={setTrack} />
      <main>
        <ClaudeOnboarding />
        {track ? (
          <TrackScreen key={track.path} track={track} />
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
