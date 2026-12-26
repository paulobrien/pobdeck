import { useState } from 'react'
import { translate } from './language.js'

/** Runs one command at a time and keeps its error, for buttons and forms. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** False if it failed. */
  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (failure) {
      // Whatever came from the deck is translated already, which this leaves as it is.
      setError(translate((failure as Error).message))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export function ErrorMessage({ error }: { error: string | null }) {
  return error === null ? null : (
    <p className="pds-alert pds-tone-destructive" role="alert">
      {error}
    </p>
  )
}
