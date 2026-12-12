import type { LearningRecord } from '../../shared/track-files'

function label(number: number): string {
  return `LR-${String(number).padStart(4, '0')}`
}

function RecordDetail({
  record,
  records,
  onOpen
}: {
  record: LearningRecord
  records: LearningRecord[]
  onOpen: (number: number) => void
}) {
  const { supersededBy } = record
  const replaces = records.filter((other) => other.supersededBy === record.number)

  return (
    <section className="record-detail" aria-label={record.title}>
      <h2>{record.title}</h2>
      <p className="muted">
        {label(record.number)} · {record.file}
      </p>

      {supersededBy !== undefined && (
        <p className="superseded">
          Superseded by{' '}
          <button className="link" onClick={() => onOpen(supersededBy)}>
            {label(supersededBy)}
          </button>
        </p>
      )}
      {replaces.length > 0 && (
        <p className="muted">
          Replaces{' '}
          {replaces.map((other) => (
            <button key={other.number} className="link" onClick={() => onOpen(other.number)}>
              {label(other.number)}
            </button>
          ))}
        </p>
      )}

      <p className="notes">{record.body}</p>

      {record.evidence && (
        <>
          <h3>Evidence</h3>
          <p className="notes">{record.evidence}</p>
        </>
      )}
      {record.implications && (
        <>
          <h3>Implications</h3>
          <p className="notes">{record.implications}</p>
        </>
      )}
    </section>
  )
}

interface RecordsViewProps {
  records: LearningRecord[]
  openNumber: number | undefined
  onOpen: (number: number) => void
}

export function RecordsView({ records, openNumber, onOpen }: RecordsViewProps) {
  const open = records.find((record) => record.number === openNumber) ?? records.at(-1)

  if (records.length === 0) {
    return <p className="muted">No learning records yet. They appear as you prove what you know.</p>
  }

  return (
    <div className="records">
      <ul className="record-list">
        {[...records].reverse().map((record) => (
          <li key={record.number}>
            <button
              className="track"
              aria-current={record.number === open?.number ? 'true' : undefined}
              onClick={() => onOpen(record.number)}
            >
              <span className="muted">{label(record.number)}</span> {record.title}
              {record.supersededBy !== undefined && <span className="badge">Superseded</span>}
            </button>
          </li>
        ))}
      </ul>
      {open && <RecordDetail record={open} records={records} onOpen={onOpen} />}
    </div>
  )
}
