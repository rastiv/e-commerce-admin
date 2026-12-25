import { useTranslation } from 'react-i18next'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card'

export function SalesChard() {
  const { t } = useTranslation('dashboard')
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{t('salesChart.title')}</CardTitle>
        <CardDescription>{t('salesChart.description')}</CardDescription>
      </CardHeader>
      <CardContent className="min-h-24"></CardContent>
    </Card>
  )
}
