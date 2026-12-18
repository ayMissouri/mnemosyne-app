import { useEffect, useState } from 'react'
import type { Profile } from '../../shared/profile'

export function ProfileScreen() {
  const [profile, setProfile] = useState<Profile | null>()

  useEffect(() => {
    const load = () => window.mnemosyne.getProfile().then((loaded) => setProfile(loaded ?? null))
    load()
    window.addEventListener('focus', load)
    const stopWatching = window.mnemosyne.onTracksChanged(load)
    return () => {
      window.removeEventListener('focus', load)
      stopWatching()
    }
  }, [])

  if (profile === undefined) return null

  return (
    <article className="profile">
      <h1>Your profile</h1>
      <p className="muted">
        Every track shares this profile, so a new track only asks what it doesn't already know.
        Claude keeps it up to date as it learns how you learn.
      </p>
      {profile ? (
        <>
          {profile.intro && <p>{profile.intro}</p>}
          {profile.sections.map((section) => (
            <section key={section.heading}>
              <h2>{section.heading}</h2>
              <p className="notes">{section.body}</p>
            </section>
          ))}
        </>
      ) : (
        <p>No profile yet. Claude writes it during your first track's interview.</p>
      )}
    </article>
  )
}
