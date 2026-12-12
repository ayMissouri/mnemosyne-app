import { parseEditorUrl } from './editor'

export type NavigationDecision = 'allow' | 'open-in-browser' | 'open-in-editor' | 'block'

function withoutHash(url: URL): string {
  return url.href.slice(0, url.href.length - url.hash.length)
}

export function decideFrameNavigation(target: string, contentScheme: string): NavigationDecision {
  if (!URL.canParse(target)) return 'block'
  const { protocol } = new URL(target)
  if (protocol === `${contentScheme}:`) return 'allow'
  if (parseEditorUrl(target)) return 'open-in-editor'
  return protocol === 'https:' ? 'open-in-browser' : 'block'
}

export function decideNavigation(target: string, current: string): NavigationDecision {
  let targetUrl: URL
  try {
    targetUrl = new URL(target)
  } catch {
    return 'block'
  }

  if (URL.canParse(current) && withoutHash(targetUrl) === withoutHash(new URL(current))) {
    return 'allow'
  }
  return targetUrl.protocol === 'https:' ? 'open-in-browser' : 'block'
}
