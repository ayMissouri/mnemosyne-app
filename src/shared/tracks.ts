export interface Track {
  name: string
  path: string
  repo: string
  layout: 'folder' | 'flat'
}

export interface ShownTrack {
  track: Track
  lesson?: string
}
