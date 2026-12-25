import { createFileRoute } from '@tanstack/react-router'
import { NotFound } from '@/components/not-found'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/not-found')({
  loader: () => ({
    crumbs: [
      { pathname: '/not-found', labelKey: translationKey('nav.notFound') },
    ],
  }),
  component: NotFound,
})
