import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from '@/components/ui/card'
import { translationKey } from '@/lib/i18n'

export const Route = createFileRoute('/_protected/unauthorized')({
  loader: () => ({
    crumbs: [
      {
        pathname: '/unauthorized',
        labelKey: translationKey('nav.unauthorized'),
      },
    ],
  }),
  component: UnauthorizedPage,
})

function UnauthorizedPage() {
  const { t } = useTranslation()
  return (
    <div className="flex justify-center mt-12">
      <Card className="bg-card-gradient min-w-[90%] sm:min-w-sm rounded-md">
        <CardContent>
          <div className="space-y-4">
            <CardTitle className="text-xl text-center">
              {t('unauthorized.title')}
            </CardTitle>
            <CardDescription className="text-red-500  text-center">
              {t('unauthorized.description')}
            </CardDescription>
            <Link
              to="/dashboard"
              className="text-blue-600 flex gap-2 items-center justify-center"
            >
              <ArrowLeft size={16} /> {t('unauthorized.backToDashboard')}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
