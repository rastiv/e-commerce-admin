import { createFileRoute } from '@tanstack/react-router'
import { NotFound } from '@/components/not-found'

export const Route = createFileRoute('/_protected/not-found')({
  loader: () => ({
    crumb: '404',
  }),
  component: NotFound,
})
