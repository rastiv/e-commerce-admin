import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { CURRENCY_CODES } from 'shopdesk-shared/currencies'
import { COUNTRY_CODES } from '@/lib/countries'
import { LANGUAGE_CODES, languageAutonym } from '@/lib/languages'
import type { Currency } from 'shopdesk-shared/currencies'
import type enCommon from '@/locales/en/common.json'
import type enUsers from '@/locales/en/users.json'

type RoleKey = `roles.${keyof typeof enUsers.roles}`
type PermissionKey = `permissions.${keyof typeof enUsers.permissions}`
type AvatarKey = `avatars.${keyof typeof enCommon.avatars}`
type AudienceKey = `audiences.${keyof typeof enCommon.audiences}`
type ColorKey = `colors.${keyof typeof enCommon.colors}`
type GenderKey = `genders.${keyof typeof enCommon.genders}`

// Roles, permissions, avatars, genders, audiences, colors, countries and
// languages are stored as ids, such as 'view_users', 'DE' or 'de', and
// shown by their translated label.
// The ids come from the data, so the keys are cast; i18n.test.ts checks
// that every id has a label. An unknown id is shown as it is.
export function useLabels() {
  const { t, i18n } = useTranslation(['users', 'common'])
  const language = i18n.resolvedLanguage ?? 'en'

  // Country names come from the browser, in the active language, so they
  // need no translation files
  const countryNames = useMemo(
    () => new Intl.DisplayNames([language], { type: 'region' }),
    [language],
  )
  const countryLabel = (code: string) => {
    try {
      return countryNames.of(code) ?? code
    } catch {
      // Not a valid region code
      return code
    }
  }

  const countryOptions = useMemo(() => {
    const collator = new Intl.Collator(language)
    return COUNTRY_CODES.map((value) => ({
      value,
      label: countryNames.of(value) ?? value,
    })).sort((a, b) => collator.compare(a.label, b.label))
  }, [countryNames, language])

  // Language names too, in the active language, such as German or немски
  const languageNames = useMemo(
    () => new Intl.DisplayNames([language], { type: 'language' }),
    [language],
  )
  const languageLabel = (code: string) => {
    try {
      return languageNames.of(code) ?? code
    } catch {
      // Not a valid language code
      return code
    }
  }

  // Currency names too, each with its code, such as "Euro (EUR)"
  const currencyNames = useMemo(
    () => new Intl.DisplayNames([language], { type: 'currency' }),
    [language],
  )
  const currencyLabel = (code: Currency) =>
    `${currencyNames.of(code) ?? code} (${code})`

  // Each with its name in itself where that differs, such as
  // "German (Deutsch)", so either name finds it
  const languageOptions = useMemo(() => {
    const collator = new Intl.Collator(language)
    // "български" and "Български" are the same name
    const sameName = new Intl.Collator(language, { sensitivity: 'accent' })
    return LANGUAGE_CODES.map((value) => {
      const name = languageNames.of(value) ?? value
      const autonym = languageAutonym(value)
      return {
        value,
        label:
          sameName.compare(name, autonym) === 0 ? name : `${name} (${autonym})`,
      }
    }).sort((a, b) => collator.compare(a.label, b.label))
  }, [languageNames, language])

  return {
    roleLabel: (role: string) =>
      t(`roles.${role}` as RoleKey, { defaultValue: role }),
    permissionLabel: (permission: string) =>
      t(`permissions.${permission}` as PermissionKey, {
        defaultValue: permission,
      }),
    avatarLabel: (avatar: string) =>
      t(`common:avatars.${avatar}` as `common:${AvatarKey}`, {
        defaultValue: avatar,
      }),
    genderLabel: (gender: string) =>
      t(`common:genders.${gender}` as `common:${GenderKey}`, {
        defaultValue: gender,
      }),
    audienceLabel: (audience: string) =>
      t(`common:audiences.${audience}` as `common:${AudienceKey}`, {
        defaultValue: audience,
      }),
    colorLabel: (color: string) =>
      t(`common:colors.${color}` as `common:${ColorKey}`, {
        defaultValue: color,
      }),
    // In the order of the shared list, the euro first
    currencyOptions: CURRENCY_CODES.map((value) => ({
      value,
      label: currencyLabel(value),
    })),
    countryLabel,
    // Sorted by name in the active language
    countryOptions,
    languageLabel,
    // Sorted by name in the active language
    languageOptions,
  }
}
