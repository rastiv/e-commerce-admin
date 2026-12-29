import { createFileRoute } from '@tanstack/react-router'
import { SettingsLayout } from '@/components/settings/settings-layout'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/settings')({
  loader: () => ({
    crumbs: [
      { pathname: '/settings', labelKey: translationKey('nav.settings') },
    ],
  }),
  component: SettingsLayout,
})
