export const channels = {
  ping: 'app:ping'
} as const

export interface MnemosyneApi {
  ping(message: string): Promise<string>
}
