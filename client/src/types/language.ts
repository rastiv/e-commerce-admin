// A language of the catalog's content, as the API sends it. The
// interface's own languages are in lib/i18n.ts.
export type CatalogLanguage = {
  code: string
  name: string
  isDefault: boolean
  isActive: boolean
  // The order in the forms, from 0
  position: number
  // How many items are translated into it
  translationCount: number
  createdAt: string // ISO 8601 timestamp
  updatedAt: string // ISO 8601 timestamp
}
