import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ ipcMain: { handle: vi.fn() } }))

const { ping } = await import('./ipc')

describe('ping', () => {
  it('answers with the message', () => {
    expect(ping('hello')).toBe('pong: hello')
  })

  it('rejects anything that is not a short string', () => {
    expect(() => ping(42)).toThrow()
    expect(() => ping('')).toThrow()
    expect(() => ping('x'.repeat(201))).toThrow()
  })
})
