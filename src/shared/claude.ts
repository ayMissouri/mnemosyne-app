export type ClaudeAuthStatus =
  { state: 'signed-in' } | { state: 'signed-out' } | { state: 'unavailable'; message: string }
