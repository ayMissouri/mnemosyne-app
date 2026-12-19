import { useEffect, useState } from 'react'
import type { LibraryRepo } from '../../shared/library'
import type { Track } from '../../shared/tracks'
import { SettingsPanel } from './SettingsPanel'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

interface Selection {
  selected: Track | undefined
  onSelect: (track: Track) => void
  onNewTrack: (repo: string) => void
}

interface SidebarProps extends Selection {
  showingProfile: boolean
  onShowProfile: () => void
  workingRepo?: string
}

function RepoGroup({
  repo,
  selected,
  onSelect,
  onNewTrack,
  working
}: { repo: LibraryRepo; working: boolean } & Selection) {
  const name = folderName(repo.path)

  return (
    <section className="repo" aria-label={name}>
      <h2 title={repo.path}>{name}</h2>
      {working && <p className="muted working">Claude is replying…</p>}
      <p className="muted">
        {repo.found ? `Opened ${dateFormat.format(new Date(repo.lastOpened))}` : 'Folder not found'}
      </p>
      {repo.tracks.length > 0 ? (
        <ul>
          {repo.tracks.map((track) => (
            <li key={track.path}>
              <button
                className="track"
                aria-current={track.path === selected?.path ? 'page' : undefined}
                onClick={() => onSelect(track)}
              >
                {track.name}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        repo.found && <p className="muted">No tracks yet</p>
      )}
      {repo.found && (
        <button className="new-track" onClick={() => onNewTrack(repo.path)}>
          New track
        </button>
      )}
    </section>
  )
}

export function Sidebar({
  selected,
  onSelect,
  onNewTrack,
  showingProfile,
  onShowProfile,
  workingRepo
}: SidebarProps) {
  const [library, setLibrary] = useState<LibraryRepo[]>([])

  useEffect(() => {
    window.mnemosyne.getLibrary().then(setLibrary)
    return window.mnemosyne.onLibraryChanged(setLibrary)
  }, [])

  return (
    <nav className="sidebar" aria-label="Tracks">
      {library.map((repo) => (
        <RepoGroup
          key={repo.path}
          repo={repo}
          selected={selected}
          onSelect={onSelect}
          onNewTrack={onNewTrack}
          working={repo.path === workingRepo}
        />
      ))}
      <button onClick={() => window.mnemosyne.openRepo()}>Open a repository</button>
      <button aria-current={showingProfile ? 'page' : undefined} onClick={onShowProfile}>
        Your profile
      </button>
      <SettingsPanel />
    </nav>
  )
}
