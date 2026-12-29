import { afterEach, describe, expect, it, vi } from 'vitest'
import { AUDIENCE_IDS } from 'shopdesk-shared/audiences'
import { avatars } from '@/components/common/avatar'
import { customerFormSchema } from '@/schemas/customer-form'
import { COLOR_IDS } from './colors'
import { COUNTRY_CODES } from './countries'
import { PERMISSIONS, ROLES } from './roles'
import i18n, {
  LANGUAGE_STORAGE_KEY,
  languages,
  resources,
  setLanguage,
} from './i18n'

// Every key path of a nested translation object, such as 'userMenu.logOut'
function keyPaths(value: unknown, prefix = ''): Array<string> {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  )
}

function valueAt(value: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (node, key) => (node as Record<string, unknown> | undefined)?.[key],
      value,
    )
}

// Run the language detection again, as on a first page load
async function detectWith(browserLanguages: Array<string>) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(browserLanguages)
  await i18n.changeLanguage()
}

afterEach(async () => {
  vi.restoreAllMocks()
  window.localStorage.clear()
  await i18n.changeLanguage('en')
})

describe('translation files', () => {
  const english = resources.en

  it.each(languages.filter(({ code }) => code !== 'en'))(
    '$code has the same keys as English',
    ({ code }) => {
      expect(keyPaths(resources[code]).sort()).toEqual(keyPaths(english).sort())
    },
  )

  it.each(languages)('$code has no empty texts', ({ code }) => {
    const empty = keyPaths(resources[code]).filter(
      (path) => valueAt(resources[code], path) === '',
    )
    expect(empty).toEqual([])
  })
})

// Roles, permissions and avatars are stored as ids and shown by a label
describe('labels for stored ids', () => {
  const english = resources.en

  it('every role has a label', () => {
    expect(Object.keys(english.users.roles).sort()).toEqual(
      Object.values(ROLES).sort(),
    )
  })

  it('every permission has a label', () => {
    expect(Object.keys(english.users.permissions).sort()).toEqual(
      Object.values(PERMISSIONS).sort(),
    )
  })

  it('every gender has a label', () => {
    expect(Object.keys(english.common.genders).sort()).toEqual(
      [...customerFormSchema.shape.gender.unwrap().options].sort(),
    )
  })

  it('every audience and color has a label', () => {
    expect(Object.keys(english.common.audiences).sort()).toEqual(
      [...AUDIENCE_IDS].sort(),
    )
    expect(Object.keys(english.common.colors).sort()).toEqual(
      [...COLOR_IDS].sort(),
    )
  })

  // Country names come from Intl.DisplayNames, which returns the code
  // itself for a code it does not know
  it.each(languages)('every country code has a name in $code', ({ code }) => {
    const names = new Intl.DisplayNames([code], { type: 'region' })
    const unnamed = COUNTRY_CODES.filter(
      (country) => names.of(country) === country,
    )
    expect(unnamed).toEqual([])
  })

  it('every avatar has a label', () => {
    expect(Object.keys(english.common.avatars).sort()).toEqual(
      Object.keys(avatars).sort(),
    )
  })
})

describe('language detection', () => {
  it('uses Bulgarian when the browser prefers it, with a region', async () => {
    await detectWith(['bg-BG', 'en'])
    expect(i18n.resolvedLanguage).toBe('bg')
    expect(document.documentElement.lang).toBe('bg')
  })

  it('does not save a detected language, only a chosen one', async () => {
    await detectWith(['bg-BG'])
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull()

    await setLanguage('en')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
    expect(i18n.resolvedLanguage).toBe('en')
  })

  it('falls back to English for an unsupported browser language', async () => {
    await detectWith(['de-DE'])
    expect(i18n.resolvedLanguage).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('prefers the saved choice to the browser language', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'bg')
    await detectWith(['en-US'])
    expect(i18n.resolvedLanguage).toBe('bg')
  })

  it('ignores a saved value that is not a supported language', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'xx')
    await detectWith(['en-US'])
    expect(i18n.resolvedLanguage).toBe('en')
  })
})
