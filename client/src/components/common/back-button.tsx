import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { lastListSearch } from '@/lib/last-list'
import { Button } from '../ui/button'

// Back to where the user came from: the list as it was left, or another page,
// such as the customer whose order this is. A page opened by its address has
// nothing before it, so there the button leads to the list.
export function BackButton({ list }: { list: '/orders' | '/customers' }) {
  const { t } = useTranslation()
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()

  return (
    <Button
      variant="outline"
      size="sm"
      className="self-start"
      onClick={() =>
        canGoBack
          ? router.history.back()
          : navigate({ to: list, search: lastListSearch(list) as never })
      }
    >
      <ArrowLeft />
      {t('form.goBack')}
    </Button>
  )
}
