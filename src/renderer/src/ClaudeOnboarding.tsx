import { useEffect, useState } from 'react'
import type { ClaudeAuthStatus } from '../../shared/claude'

type AuthView = ClaudeAuthStatus | { state: 'checking' }

export function ClaudeOnboarding() {
  const [status, setStatus] = useState<AuthView>({ state: 'checking' })
  const [signInOpened, setSignInOpened] = useState(false)

  useEffect(() => {
    window.mnemosyne.getClaudeAuthStatus().then(setStatus)
  }, [])

  const recheckStatus = async () => {
    setStatus({ state: 'checking' })
    setStatus(await window.mnemosyne.getClaudeAuthStatus())
  }

  if (status.state === 'signed-in') {
    return <p className="claude-status">Claude Code is ready.</p>
  }

  const openSignIn = async () => {
    setSignInOpened(false)
    try {
      await window.mnemosyne.signInToClaude()
      setStatus({ state: 'signed-out' })
      setSignInOpened(true)
    } catch {
      setStatus({
        state: 'unavailable',
        message: 'Mnemosyne could not open Claude Code sign-in. Try again.'
      })
    }
  }

  return (
    <section className="onboarding" aria-labelledby="claude-onboarding-title">
      <h2 id="claude-onboarding-title">Connect Claude Code</h2>
      <p>
        Use your Claude subscription through Claude Code&apos;s own sign-in window. You can keep
        browsing tracks while signed out.
      </p>
      {status.state === 'unavailable' && <p role="alert">{status.message}</p>}
      <div className="onboarding-actions">
        <button disabled={status.state === 'checking'} onClick={openSignIn}>
          {status.state === 'checking'
            ? 'Checking Claude Code…'
            : signInOpened
              ? 'Open sign-in again'
              : 'Sign in to Claude Code'}
        </button>
        {signInOpened && <button onClick={recheckStatus}>I&apos;ve signed in</button>}
      </div>
      {signInOpened && status.state === 'signed-out' && (
        <p className="muted">
          Finish signing in through the Claude Code window, then come back here.
        </p>
      )}
      <p className="muted">
        Claude Code stores your login. Mnemosyne never sees or stores your credentials.
      </p>
    </section>
  )
}
