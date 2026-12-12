import type { Settings } from '../shared/settings'

export type Editor = Settings['editor']

const editorSchemes: Record<Editor, string> = {
  vscode: 'vscode',
  'vscode-insiders': 'vscode-insiders',
  cursor: 'cursor',
  windsurf: 'windsurf',
  vscodium: 'vscodium'
}

const knownSchemes = new Set(Object.values(editorSchemes).map((scheme) => `${scheme}:`))

export function editorUrl(editor: Editor, path: string, line?: number): string {
  const segments = path.replace(/\\/g, '/').split('/')
  const encoded = segments
    .map((segment) => (/^[A-Za-z]:$/.test(segment) ? segment : encodeURIComponent(segment)))
    .join('/')
  const absolute = encoded.startsWith('/') ? encoded : `/${encoded}`
  return `${editorSchemes[editor]}://file${absolute}${line ? `:${line}` : ''}`
}

export function parseEditorUrl(url: string): { path: string; line?: number } | undefined {
  if (!URL.canParse(url)) return undefined
  const parsed = new URL(url)
  if (!knownSchemes.has(parsed.protocol) || parsed.host !== 'file') return undefined

  let decoded: string
  try {
    decoded = decodeURIComponent(parsed.pathname)
  } catch {
    return undefined
  }

  const match = /^(.*?)(?::(\d+))?(?::\d+)?$/.exec(decoded)
  const path = (match?.[1] ?? '').replace(/^\/([A-Za-z]:)/, '$1')
  if (!path) return undefined
  return match?.[2] ? { path, line: Number(match[2]) } : { path }
}
