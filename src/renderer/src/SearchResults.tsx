import type { SearchResult } from '../../shared/track-files'

const kinds: Record<SearchResult['kind'], string> = {
  lesson: 'Lesson',
  reference: 'Reference',
  record: 'Learning record',
  notes: 'Notes',
  mission: 'Mission'
}

interface SearchResultsProps {
  query: string
  results: SearchResult[] | undefined
  onOpen: (result: SearchResult) => void
}

export function SearchResults({ query, results, onOpen }: SearchResultsProps) {
  if (!results) return null
  if (results.length === 0)
    return <p className="muted">Nothing in this track mentions “{query}”.</p>

  return (
    <ul className="results" aria-label="Search results">
      {results.map((result) => (
        <li key={`${result.kind}:${result.file}`}>
          <button className="result" onClick={() => onOpen(result)}>
            <span className="kind">{kinds[result.kind]}</span>
            <strong>{result.title}</strong>
            <span className="snippet">{result.snippet}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
