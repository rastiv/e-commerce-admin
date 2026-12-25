import { useTranslation } from 'react-i18next'
import type { CommonKey } from '@/lib/i18n'

// A page that is not built yet
export function UnderConstruction({ titleKey }: { titleKey: CommonKey }) {
  const { t } = useTranslation()

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-semibold">{t(titleKey)}</h3>
      </div>
      <div className="font-semibold uppercase text-teal-600">
        {t('underConstruction.title')}
      </div>
      <div className="text-sm text-muted-foreground">
        {t('underConstruction.description')}
      </div>
    </div>
  )
}
