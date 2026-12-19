import { useEffect, useState } from 'react'
import type { Track } from '../../shared/tracks'
import { ChatPanel } from './ChatPanel'
import { ClaudeOnboarding } from './ClaudeOnboarding'
import { ProfileScreen } from './ProfileScreen'
import { folderName, Sidebar } from './Sidebar'
import { TrackScreen } from './TrackScreen'

export function App() {
  const [track, setTrack] = useState<Track>()
  const [newTrackRepo, setNewTrackRepo] = useState<string>()
  const [showingProfile, setShowingProfile] = useState(false)
  const [shownCount, setShownCount] = useState(0)
  const [shownLesson, setShownLesson] = useState<string>()
  const [workingRepo, setWorkingRepo] = useState<string>()

  const show = (view: { track?: Track; newTrackRepo?: string; profile?: boolean }) => {
    setTrack(view.track)
    setNewTrackRepo(view.newTrackRepo)
    setShowingProfile(view.profile ?? false)
    setShownLesson(undefined)
  }

  const openTrack = (opened: Track) => show({ track: opened })
  const startTrack = (repo: string) => show({ newTrackRepo: repo })

  useEffect(
    () =>
      window.mnemosyne.onShowTrack((shown) => {
        setTrack(shown.track)
        setNewTrackRepo(undefined)
        setShowingProfile(false)
        setShownLesson(shown.lesson)
        setShownCount((count) => count + 1)
      }),
    []
  )

  useEffect(
    () =>
      window.mnemosyne.onChatEvent((event, from) => {
        if (event.type !== 'busy') return
        setWorkingRepo((working) => (event.busy ? from : working === from ? undefined : working))
      }),
    []
  )

  const repo = track?.repo ?? newTrackRepo

  return (
    <div className="layout">
      <Sidebar
        selected={track}
        onSelect={openTrack}
        onNewTrack={startTrack}
        showingProfile={showingProfile}
        onShowProfile={() => show({ profile: true })}
        workingRepo={workingRepo}
      />
      <main>
        <ClaudeOnboarding />
        {showingProfile ? (
          <ProfileScreen />
        ) : track ? (
          <TrackScreen key={`${track.path}#${shownCount}`} track={track} lesson={shownLesson} />
        ) : newTrackRepo ? (
          <>
            <h1>New track in {folderName(newTrackRepo)}</h1>
            <p className="muted">
              Tell Claude what you want to learn in the chat. It will ask you a few questions, write
              the track's mission, and the track will open here.
            </p>
          </>
        ) : (
          <>
            <h1>Mnemosyne</h1>
            <p className="muted">Pick a track to see where you left off.</p>
          </>
        )}
      </main>
      <ChatPanel
        key={repo ?? ''}
        repo={repo}
        startingTrack={!track && newTrackRepo !== undefined}
      />
    </div>
  )
}
