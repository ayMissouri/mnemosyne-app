import { describe, expect, it } from 'vitest'
import { htmlText, htmlTitle } from './html'

describe('htmlText', () => {
  it('keeps the words and drops tags, scripts and styles', () => {
    expect(
      htmlText(
        '<title>Ignored</title><style>h1{color:red}</style><h1>Table&nbsp;tests</h1><p>Use <code>t.Run</code> &amp; names.</p><script>alert(1)</script>'
      )
    ).toBe('Table tests Use t.Run & names.')
  })
})

describe('htmlTitle', () => {
  it('reads the page title, then the first heading, then the file name', () => {
    expect(htmlTitle('<title>Table tests &amp; subtests</title>', '0001-a.html')).toBe(
      'Table tests & subtests'
    )
    expect(htmlTitle('<h1>Why <em>tests</em> start red</h1>', '0002-b.html')).toBe(
      'Why tests start red'
    )
    expect(htmlTitle('<p>No heading</p>', '0003-reading-stack-traces.html')).toBe(
      'reading stack traces'
    )
    expect(htmlTitle('', 'glossary.html')).toBe('glossary')
  })
})
