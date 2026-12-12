import { app, session, shell, type WebContents } from 'electron'
import { decideFrameNavigation, decideNavigation } from './navigation'
import { parseEditorUrl } from './editor'
import { openInEditor } from './open-in-editor'
import { trackScheme } from './track-content'

function harden(contents: WebContents): void {
  contents.on('will-navigate', (event) => {
    const decision = decideNavigation(event.url, contents.getURL())
    if (decision === 'allow') return
    event.preventDefault()
    if (decision === 'open-in-browser') shell.openExternal(event.url)
  })

  contents.on('will-frame-navigate', (event) => {
    if (event.isMainFrame) return
    const decision = decideFrameNavigation(event.url, trackScheme)
    if (decision === 'allow') return
    event.preventDefault()
    if (decision === 'open-in-browser') shell.openExternal(event.url)
    const target = decision === 'open-in-editor' ? parseEditorUrl(event.url) : undefined
    if (target) openInEditor(target.path, target.line).catch((error) => console.warn(error))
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
