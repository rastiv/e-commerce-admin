import 'i18next'
import type { defaultNS, resources } from '@/lib/i18n'

// Type the translation keys against the English files, so a misspelled
// key is a type error
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: typeof defaultNS
    resources: (typeof resources)['en']
  }
}
