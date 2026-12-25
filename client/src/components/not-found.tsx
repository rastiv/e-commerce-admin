import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from '@/components/ui/card'

export function NotFound() {
  const { t } = useTranslation()
  const { currentUser, accessToken } = useAuth()
  const isSignedIn = Boolean(currentUser && accessToken)

  return (
    <div className="flex justify-center mt-12">
      <Card className="bg-card-gradient min-w-[90%] sm:min-w-sm rounded-md">
        <CardContent>
          <div className="space-y-4">
            <CardTitle className="text-xl text-center">404</CardTitle>
            <CardDescription className="text-red-500 text-center">
              {t('notFound.description')}
            </CardDescription>
            <Link
              to={isSignedIn ? '/dashboard' : '/login'}
              className="text-blue-600 flex gap-2 items-center justify-center"
            >
              <ArrowLeft size={16} />
              {isSignedIn
                ? t('notFound.backToDashboard')
                : t('notFound.backToLogin')}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
