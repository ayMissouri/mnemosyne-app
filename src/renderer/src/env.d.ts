import type { MnemosyneApi } from '../../shared/api'

declare global {
  interface Window {
    mnemosyne: MnemosyneApi
  }
}
