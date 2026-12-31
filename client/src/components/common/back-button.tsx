import { useCanGoBack, useNavigate, useRouter } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { lastListSearch } from '@/lib/last-list'
import { Button } from '../ui/button'

function BackButtonView({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <Button
      variant="outline"
      size="sm"
      className="self-start"
      onClick={onClick}
    >
      <ArrowLeft />
      {t('form.goBack')}
    </Button>
  )
}

// Back to one known address, with its search
export function BackToButton({ href }: { href: string }) {
  const router = useRouter()
  return <BackButtonView onClick={() => router.history.push(href)} />
}

// Back to where the user came from: the list as it was left, or another page,
// such as the customer whose order this is. A page opened by its address has
// nothing before it, so there the button leads to the list.
export function BackButton({ list }: { list: '/orders' | '/customers' }) {
  const router = useRouter()
  const navigate = useNavigate()
  const canGoBack = useCanGoBack()

  return (
    <BackButtonView
      onClick={() =>
        canGoBack
          ? router.history.back()
          : navigate({ to: list, search: lastListSearch(list) as never })
      }
    />
  )
}
