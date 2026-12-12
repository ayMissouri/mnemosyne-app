import { useEffect, useState } from 'react'
import type { LibraryRepo } from '../../shared/library'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

function RepoGroup({ repo }: { repo: LibraryRepo }) {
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
            <li key={track.path}>{track.name}</li>
          ))}
        </ul>
      ) : (
        repo.found && <p className="muted">No tracks yet</p>
      )}
    </section>
  )
}

export function Sidebar() {
  const [library, setLibrary] = useState<LibraryRepo[]>([])

  useEffect(() => {
    window.mnemosyne.getLibrary().then(setLibrary)
    return window.mnemosyne.onLibraryChanged(setLibrary)
  }, [])

  return (
    <nav className="sidebar" aria-label="Tracks">
      {library.map((repo) => (
        <RepoGroup key={repo.path} repo={repo} />
      ))}
      <button onClick={() => window.mnemosyne.openRepo()}>Open a repository</button>
    </nav>
  )
}
