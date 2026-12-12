export interface Section {
  heading: string
  body: string
}

export interface Document {
  title: string | undefined
  frontmatter: Record<string, string>
  intro: string
  sections: Section[]
}

function readFrontmatter(lines: string[]): { frontmatter: Record<string, string>; rest: string[] } {
  if (lines[0]?.trim() !== '---') return { frontmatter: {}, rest: lines }
  const end = lines.indexOf('---', 1)
  if (end === -1) return { frontmatter: {}, rest: lines }

  const frontmatter: Record<string, string> = {}
  for (const line of lines.slice(1, end)) {
    const match = /^([\w-]+):\s*(.*)$/.exec(line)
    if (match?.[1]) frontmatter[match[1].toLowerCase()] = (match[2] ?? '').trim()
  }
  return { frontmatter, rest: lines.slice(end + 1) }
}

export function parseDocument(markdown: string): Document {
  const { frontmatter, rest } = readFrontmatter(markdown.replace(/\r\n/g, '\n').split('\n'))

  let title: string | undefined
  const intro: string[] = []
  const sections: { heading: string; lines: string[] }[] = []
  let inCode = false

  for (const line of rest) {
    if (line.trimStart().startsWith('```')) inCode = !inCode
    const heading = inCode ? null : /^(#{1,2})\s+(.*\S)\s*$/.exec(line)

    if (heading?.[1] === '#' && title === undefined && sections.length === 0) {
      title = heading[2]
    } else if (heading?.[1] === '##' && heading[2]) {
      sections.push({ heading: heading[2], lines: [] })
    } else {
      const current = sections.at(-1)
      if (current) current.lines.push(line)
      else intro.push(line)
    }
  }

  return {
    title,
    frontmatter,
    intro: intro.join('\n').trim(),
    sections: sections.map(({ heading, lines }) => ({ heading, body: lines.join('\n').trim() }))
  }
}

export function findSection(document: Document, heading: string): string {
  const wanted = heading.toLowerCase()
  return document.sections.find((section) => section.heading.toLowerCase() === wanted)?.body ?? ''
}

export function listItems(body: string): string[] {
  const items: string[] = []
  for (const line of body.split('\n')) {
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)
    if (bullet) items.push(bullet[1]?.trim() ?? '')
    else if (line.trim() && items.length > 0) items[items.length - 1] += ` ${line.trim()}`
  }
  return items.filter(Boolean)
}
