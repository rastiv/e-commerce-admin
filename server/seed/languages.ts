// The languages of the catalog's content: English, the default, which every
// item has, and Bulgarian. The interface has the same two, in the client's
// translation files.

export type SeedLanguage = {
  code: string
  name: string
  isDefault: boolean
  isActive: boolean
  position: number
  createdAt: string
  updatedAt: string
}

export const DEFAULT_LANGUAGE = 'en'

export const seedLanguages: Array<SeedLanguage> = [
  {
    code: DEFAULT_LANGUAGE,
    name: 'English',
    isDefault: true,
    isActive: true,
    position: 0,
    createdAt: '2026-01-05T08:00:00.000Z',
    updatedAt: '2026-01-05T08:00:00.000Z',
  },
  {
    code: 'bg',
    name: 'Български',
    isDefault: false,
    isActive: true,
    position: 1,
    createdAt: '2026-01-05T08:00:00.000Z',
    updatedAt: '2026-01-05T08:00:00.000Z',
  },
]
