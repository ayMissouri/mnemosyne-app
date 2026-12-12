import { describe, expect, it } from 'vitest'
import { editorUrl, parseEditorUrl } from './editor'

describe('editorUrl', () => {
  it('builds a URL for each editor, with an optional line', () => {
    expect(editorUrl('vscode', '/Users/ahmed/dev/shop/main.go', 12)).toBe(
      'vscode://file/Users/ahmed/dev/shop/main.go:12'
    )
    expect(editorUrl('cursor', '/Users/ahmed/dev/shop')).toBe('cursor://file/Users/ahmed/dev/shop')
  })

  it('keeps Windows drive letters and uses forward slashes', () => {
    expect(editorUrl('vscode', 'C:\\Users\\ahmed\\dev\\shop\\main.go', 3)).toBe(
      'vscode://file/C:/Users/ahmed/dev/shop/main.go:3'
    )
  })

  it('encodes characters that would break the URL', () => {
    expect(editorUrl('vscodium', '/work/my shop/#1.go')).toBe(
      'vscodium://file/work/my%20shop/%231.go'
    )
  })
})

describe('parseEditorUrl', () => {
  it('reads the path and line back out of an editor URL', () => {
    expect(parseEditorUrl('vscode://file/Users/ahmed/dev/shop/main.go:12:5')).toEqual({
      path: '/Users/ahmed/dev/shop/main.go',
      line: 12
    })
    expect(parseEditorUrl('cursor://file/C:/Users/ahmed/dev/shop/main.go:3')).toEqual({
      path: 'C:/Users/ahmed/dev/shop/main.go',
      line: 3
    })
    expect(parseEditorUrl('vscode://file/work/my%20shop/main.go')).toEqual({
      path: '/work/my shop/main.go'
    })
  })

  it('round-trips what editorUrl builds', () => {
    const path = '/work/my shop/#1.go'
    expect(parseEditorUrl(editorUrl('windsurf', path, 7))).toEqual({ path, line: 7 })
  })

  it('ignores other links', () => {
    expect(parseEditorUrl('https://go.dev/')).toBeUndefined()
    expect(parseEditorUrl('vscode://extension/golang.go')).toBeUndefined()
    expect(parseEditorUrl('vscode://file/%E0%A4%A')).toBeUndefined()
  })
})
