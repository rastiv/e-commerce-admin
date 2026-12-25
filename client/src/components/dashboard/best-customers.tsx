import { useTranslation } from 'react-i18next'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../ui/card'

export function BestCustomers() {
  const { t } = useTranslation('dashboard')
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>{t('bestCustomers.title')}</CardTitle>
        <CardDescription>{t('bestCustomers.description')}</CardDescription>
      </CardHeader>
      <CardContent className="min-h-24"></CardContent>
    </Card>
  )
}
