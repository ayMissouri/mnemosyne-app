export type ChatEvent =
  | { type: 'text'; text: string }
  | { type: 'reply-end'; text: string }
  | { type: 'error'; message: string }
