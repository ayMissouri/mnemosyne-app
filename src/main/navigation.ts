export type NavigationDecision = 'allow' | 'open-in-browser' | 'block'

function withoutHash(url: URL): string {
  return url.href.slice(0, url.href.length - url.hash.length)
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
