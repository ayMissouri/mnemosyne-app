const entities: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' '
}

function decode(text: string): string {
  return text.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => entities[entity] ?? entity)
}

export function htmlText(html: string): string {
  return decode(
    html
      .replace(/<(script|style|title)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
  ).trim()
}

export function htmlTitle(html: string, file: string): string {
  const raw =
    /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ??
    /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]
  return (
    (raw && htmlText(raw)) ||
    file
      .replace(/^\d{4}-/, '')
      .replace(/\.html$/, '')
      .replace(/-/g, ' ')
  )
}
