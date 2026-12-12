import { createHash } from 'node:crypto'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { net, protocol } from 'electron'

export const trackScheme = 'mnemosyne-track'

const servedFolders = ['lessons', 'reference', 'assets']

const lessonPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  "connect-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ')

const allowedTracks = new Map<string, string>()

export function allowTrack(trackPath: string): string {
  const id = createHash('sha256').update(resolve(trackPath)).digest('hex').slice(0, 16)
  allowedTracks.set(id, resolve(trackPath))
  return `${trackScheme}://${id}/`
}

export function resolveTrackFile(root: string, pathname: string): string | undefined {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return undefined
  }

  const file = resolve(root, `.${decoded}`)
  const inside = relative(root, file)
  if (!inside || inside.startsWith('..') || isAbsolute(inside)) return undefined
  return servedFolders.includes(inside.split(sep)[0] ?? '') ? file : undefined
}

export function registerTrackScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: trackScheme, privileges: { standard: true, secure: true } }
  ])
}

export function serveTrackContent(): void {
  protocol.handle(trackScheme, async (request) => {
    const url = new URL(request.url)
    const root = allowedTracks.get(url.host)
    const file = root && resolveTrackFile(root, url.pathname)
    if (!file) return new Response('Not found', { status: 404 })

    const response = await net.fetch(pathToFileURL(file).toString())
    const headers = new Headers(response.headers)
    headers.set('Content-Security-Policy', lessonPolicy)
    return new Response(response.body, { status: response.status, headers })
  })
}
