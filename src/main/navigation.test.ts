import { describe, expect, it } from 'vitest'
import { decideFrameNavigation, decideNavigation } from './navigation'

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

describe('decideFrameNavigation', () => {
  it('lets lessons link to each other and sends https links to the browser', () => {
    expect(
      decideFrameNavigation('mnemosyne-track://abc/lessons/0002-b.html', 'mnemosyne-track')
    ).toBe('allow')
    expect(decideFrameNavigation('https://go.dev/doc/', 'mnemosyne-track')).toBe('open-in-browser')
    expect(decideFrameNavigation('vscode://file/work/shop/main.go:3', 'mnemosyne-track')).toBe(
      'open-in-editor'
    )
  })

  it('blocks everything else', () => {
    expect(decideFrameNavigation('file:///C:/Users/', 'mnemosyne-track')).toBe('block')
    expect(decideFrameNavigation('http://example.com/', 'mnemosyne-track')).toBe('block')
    expect(decideFrameNavigation('nonsense', 'mnemosyne-track')).toBe('block')
  })
})
