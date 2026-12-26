import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { LogoIcon } from '@/components/common/logo'

export function DashboardMessage() {
  const { t } = useTranslation('dashboard')
  const { currentUser } = useAuth()

  return (
    <div className="flex flex-col justify-center items-center gap-4">
      <LogoIcon className="size-20 md:size-28" />

      <div className="flex flex-col md:flex-row gap-1 justify-center items-center">
        <h1 className="text-2xl md:text-3xl">{t('welcome')}</h1>
        <h1 className="text-2xl md:text-3xl font-semibold">{`${currentUser?.firstName} ${currentUser?.lastName}`}</h1>
      </div>
    </div>
  )
}
