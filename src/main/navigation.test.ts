import { describe, expect, it } from 'vitest'
import { decideNavigation } from './navigation'

const app = 'file:///C:/Program%20Files/Mnemosyne/resources/app/out/renderer/index.html'

describe('decideNavigation', () => {
  it('allows reloading the current page', () => {
    expect(decideNavigation(app, app)).toBe('allow')
    expect(decideNavigation(`${app}#lessons`, app)).toBe('allow')
    expect(decideNavigation('http://localhost:5173/', 'http://localhost:5173/')).toBe('allow')
  })

  it('sends https links to the browser', () => {
    expect(decideNavigation('https://go.dev/doc/', app)).toBe('open-in-browser')
  })

  it('blocks everything else', () => {
    expect(decideNavigation('http://example.com/', app)).toBe('block')
    expect(decideNavigation('file:///C:/Windows/System32/', app)).toBe('block')
    expect(decideNavigation('javascript:alert(1)', app)).toBe('block')
    expect(decideNavigation('not a url', app)).toBe('block')
  })
})
