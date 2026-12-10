// What a form's Save waits for: a field still busy (a photo uploading)
// tells the form it's in, and the form holds its submit until none is.
// EntityForm and FormDialog provide it; ImageField reports to it. Outside
// either form there's no context and nothing reports.
import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react'

/** Reports one field's wait: what it waits for ("Photo"), or null when done. */
export type ReportWait = (key: string, waitingFor: string | null) => void

export const FormWaitsContext = createContext<ReportWait | null>(null)

/** The form's side: what it waits for first (or null), and the reporter for its fields. */
export function useFormWaits(): { waitingFor: string | null; report: ReportWait } {
  const [waits, setWaits] = useState<ReadonlyMap<string, string>>(() => new Map())
  const report = useCallback<ReportWait>((key, waitingFor) => {
    setWaits((current) => {
      if (waitingFor === null ? !current.has(key) : current.get(key) === waitingFor) return current
      const next = new Map(current)
      if (waitingFor === null) next.delete(key)
      else next.set(key, waitingFor)
      return next
    })
  }, [])
  const first = waits.values().next()
  return { waitingFor: first.done ? null : first.value, report }
}

/** A field's side: tells the form it's in what it waits for while it does, and nothing once it's gone. */
export function useReportWait(waitingFor: string | null) {
  const report = useContext(FormWaitsContext)
  const key = useId()
  useEffect(() => {
    report?.(key, waitingFor)
  }, [report, key, waitingFor])
  useEffect(() => () => report?.(key, null), [report, key])
}
