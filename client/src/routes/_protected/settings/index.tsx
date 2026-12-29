import { createFileRoute, redirect } from '@tanstack/react-router'
import { settingsPagesFor } from '@/components/settings/use-settings-pages'

// /settings opens the first page that the user may see
export const Route = createFileRoute('/_protected/settings/')({
  beforeLoad: ({ context: { auth } }) => {
    const page = settingsPagesFor(auth.hasPermission).at(0)
    throw redirect({ to: page?.to ?? '/unauthorized', replace: true })
  },
})
