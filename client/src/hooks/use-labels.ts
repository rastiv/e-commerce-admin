import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { COUNTRY_CODES } from '@/lib/countries'
import type enCommon from '@/locales/en/common.json'
import type enUsers from '@/locales/en/users.json'

type RoleKey = `roles.${keyof typeof enUsers.roles}`
type PermissionKey = `permissions.${keyof typeof enUsers.permissions}`
type AvatarKey = `avatars.${keyof typeof enCommon.avatars}`
type GenderKey = `genders.${keyof typeof enCommon.genders}`

// Roles, permissions, avatars, genders and countries are stored as ids,
// such as 'view_users' or 'DE', and shown by their translated label.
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
    countryLabel,
    // Sorted by name in the active language
    countryOptions,
  }
}
