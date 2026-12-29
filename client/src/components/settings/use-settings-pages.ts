import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import type { CommonKey } from '@/lib/i18n'
import type { Permission } from '@/lib/roles'

type SettingsPage = {
  to:
    | '/settings/general'
    | '/settings/languages'
    | '/settings/taxes'
    | '/settings/payments'
    | '/settings/shipping'
    | '/settings/roles'
  titleKey: CommonKey
  permission: Permission
}

// The pages of the settings, in the order of their menu
const PAGES: Array<SettingsPage> = [
  {
    to: '/settings/general',
    titleKey: 'nav.general',
    permission: PERMISSIONS.VIEW_SETTINGS,
  },
  {
    to: '/settings/languages',
    titleKey: 'nav.languages',
    permission: PERMISSIONS.VIEW_LANGUAGES,
  },
  {
    to: '/settings/taxes',
    titleKey: 'nav.taxes',
    permission: PERMISSIONS.VIEW_SETTINGS,
  },
  {
    to: '/settings/payments',
    titleKey: 'nav.payments',
    permission: PERMISSIONS.VIEW_SETTINGS,
  },
  {
    to: '/settings/shipping',
    titleKey: 'nav.shipping',
    permission: PERMISSIONS.VIEW_SETTINGS,
  },
  {
    to: '/settings/roles',
    titleKey: 'nav.roles',
    permission: PERMISSIONS.VIEW_SETTINGS,
  },
]

export const settingsPagesFor = (
  hasPermission: (permission: Permission) => boolean,
) => PAGES.filter(({ permission }) => hasPermission(permission))

// The ones the user may open. The sidebar shows the settings when there is
// at least one.
export const useSettingsPages = () => settingsPagesFor(useAuth().hasPermission)
