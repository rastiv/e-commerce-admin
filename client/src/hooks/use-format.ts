import { useMemo } from 'react'
import { createFormatters } from '@/lib/format'
import { useLanguage } from './use-language'

// Date, number and currency formatters in the active language. Format
// when rendering, never in a query function or a loader: their results
// are cached and would stay in the old language.
export function useFormat() {
  const language = useLanguage()
  return useMemo(() => createFormatters(language), [language])
}
