import { useEffect, useState } from 'react'
import type { LibraryRepo } from '../../shared/library'
import type { Track } from '../../shared/tracks'
import { SettingsPanel } from './SettingsPanel'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

interface Selection {
  selected: Track | undefined
  onSelect: (track: Track) => void
}

function RepoGroup({ repo, selected, onSelect }: { repo: LibraryRepo } & Selection) {
  const name = folderName(repo.path)

  return (
    <section className="repo" aria-label={name}>
      <h2 title={repo.path}>{name}</h2>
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
    </section>
  )
}

export function Sidebar({ selected, onSelect }: Selection) {
  const [library, setLibrary] = useState<LibraryRepo[]>([])

  useEffect(() => {
    window.mnemosyne.getLibrary().then(setLibrary)
    return window.mnemosyne.onLibraryChanged(setLibrary)
  }, [])

  return (
    <nav className="sidebar" aria-label="Tracks">
      {library.map((repo) => (
        <RepoGroup key={repo.path} repo={repo} selected={selected} onSelect={onSelect} />
      ))}
      <button onClick={() => window.mnemosyne.openRepo()}>Open a repository</button>
      <SettingsPanel />
    </nav>
  )
}
