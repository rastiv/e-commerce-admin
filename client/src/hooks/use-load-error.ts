import { useEffect } from 'react'
import { toast } from 'sonner'
import { useApiErrorMessage } from './use-api-error-message'

// Says once that a list could not load. A 401 signs the user out in
// lib/api-client.ts.
export function useLoadError(
  error: Error | null,
  toText: (message: string) => string,
) {
  const apiErrorMessage = useApiErrorMessage()

  useEffect(() => {
    if (error) toast.error(toText(apiErrorMessage(error)))
  }, [error])
}
