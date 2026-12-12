import { describe, expect, it } from 'vitest'
import { findSection, listItems, parseDocument } from './markdown'

describe('parseDocument', () => {
  it('splits a title, intro and sections', () => {
    const document = parseDocument('# Title\n\nIntro line.\n\n## First\nOne\n\n## Second\nTwo\n')

    expect(document.title).toBe('Title')
    expect(document.intro).toBe('Intro line.')
    expect(document.sections).toEqual([
      { heading: 'First', body: 'One' },
      { heading: 'Second', body: 'Two' }
    ])
  })

  it('reads frontmatter with lowercase keys', () => {
    const document = parseDocument('---\nStatus: superseded by LR-0004\n---\n# Title\n')
    expect(document.frontmatter).toEqual({ status: 'superseded by LR-0004' })
    expect(document.title).toBe('Title')
  })

  it('ignores headings inside code blocks', () => {
    const document = parseDocument('# Title\n\n```md\n## Not a section\n```\n')
    expect(document.sections).toEqual([])
    expect(document.intro).toContain('## Not a section')
  })

  it('handles Windows line endings', () => {
    const document = parseDocument('# Title\r\n\r\n## Why\r\nBecause.\r\n')
    expect(findSection(document, 'why')).toBe('Because.')
  })
})

describe('listItems', () => {
  it('reads bullets and joins wrapped lines', () => {
    expect(listItems('- one\n* two\n  continued\n\n- three')).toEqual([
      'one',
      'two continued',
      'three'
    ])
  })
})
