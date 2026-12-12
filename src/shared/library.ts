import type { Repo } from './repos'
import type { Track } from './tracks'

export interface LibraryRepo extends Repo {
  found: boolean
  tracks: Track[]
}
