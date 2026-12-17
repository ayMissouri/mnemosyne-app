import { describe, expect, it } from 'vitest'
import { latestVersion } from './plugin-version.mjs'

describe('latestVersion', () => {
  it('picks the newest release by number, not by text', () => {
    expect(latestVersion(['v1.2', 'v1.10', 'v1.9'])).toBe('v1.10')
    expect(latestVersion(['v1.4', 'v2.0', 'v1.12'])).toBe('v2.0')
  })

  it('ignores tags that are not releases', () => {
    expect(latestVersion(['v2.0', 'v3.0-beta', 'nightly'])).toBe('v2.0')
    expect(latestVersion(['nightly'])).toBeUndefined()
  })
})
