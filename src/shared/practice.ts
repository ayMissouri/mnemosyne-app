export interface TestRun {
  status: 'passed' | 'failed' | 'timed-out'
  exitCode: number | null
  output: string
  durationMs: number
}

export type TestRunResult = { ran: true; run: TestRun } | { ran: false; reason: string }
