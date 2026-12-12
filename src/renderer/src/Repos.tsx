import { useEffect, useState } from 'react'
import type { Repo } from '../../shared/repos'

function folderName(path: string): string {
  return path.split(/[\\/]/).filter(Boolean).pop() ?? path
}

export function Repos() {
  const [repos, setRepos] = useState<Repo[]>([])

  useEffect(() => {
    window.mnemosyne.listRepos().then(setRepos)
  }, [])

  async function openRepo() {
    setRepos(await window.mnemosyne.openRepo())
  }

  return (
    <section aria-label="Repositories">
      <button onClick={openRepo}>Open a repository</button>
      <ul>
        {repos.map((repo) => (
          <li key={repo.path} title={repo.path}>
            {folderName(repo.path)}
          </li>
        ))}
      </ul>
    </section>
  )
}
