import { app, session, shell, type WebContents } from 'electron'
import { decideNavigation } from './navigation'

function harden(contents: WebContents): void {
  contents.on('will-navigate', (event) => {
    const decision = decideNavigation(event.url, contents.getURL())
    if (decision === 'allow') return
    event.preventDefault()
    if (decision === 'open-in-browser') shell.openExternal(event.url)
  })

  contents.setWindowOpenHandler(({ url }) => {
    if (decideNavigation(url, contents.getURL()) === 'open-in-browser') shell.openExternal(url)
    return { action: 'deny' }
  })

  contents.on('will-attach-webview', (event) => event.preventDefault())
}

export function applySecurityPolicy(): void {
  app.on('web-contents-created', (_event, contents) => harden(contents))
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false)
  )
}
