import { useTranslation } from 'react-i18next'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card'

export function BestSellingProducts() {
  const { t } = useTranslation('dashboard')
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{t('bestSellingProducts.title')}</CardTitle>
        <CardDescription>
          {t('bestSellingProducts.description')}
        </CardDescription>
      </CardHeader>
      <CardContent className="min-h-24"></CardContent>
    </Card>
  )
}
