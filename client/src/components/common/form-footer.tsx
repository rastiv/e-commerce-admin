import { useLocation, useRouter } from '@tanstack/react-router'
import { ArrowLeft, Check, LoaderCircleIcon, RefreshCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'

type FormFooterProps = {
  isEditMode?: boolean
  form: any
  isLoading?: boolean
  // For a page that no list leads to, such as the settings
  hideBack?: boolean
}

export function FormFooter({
  isEditMode = false,
  form,
  isLoading = false,
  hideBack = false,
}: FormFooterProps) {
  const { t } = useTranslation()
  const isChanged = Object.keys(form.formState.dirtyFields).length > 0
  const router = useRouter()
  const { pathname } = useLocation()
  const tableState = JSON.parse(
    window.localStorage.getItem('tableState') ?? '{}',
  )

  const goBack = () => {
    if (
      tableState.pathname &&
      pathname.includes(tableState.pathname) &&
      Object.keys(tableState.search ?? {}).length > 0
    ) {
      router.navigate({
        to: tableState.pathname,
        search: tableState.search,
      })
    } else {
      router.history.go(-1)
    }
  }

  const buttons = (
    <>
      {!hideBack && (
        <Button
          type="button"
          variant="ghost"
          className="flex items-center gap-2 text-sm"
          onClick={goBack}
        >
          <ArrowLeft className="w-4 h-4" />
          {t('form.goBack')}
        </Button>
      )}
      <div className="ml-auto flex justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => form.reset()}
          disabled={isLoading || !isChanged}
        >
          <RefreshCcw />
          {t('form.discard')}
        </Button>
        <Button type="submit" disabled={isLoading || !isChanged}>
          {isLoading ? (
            <LoaderCircleIcon className="animate-spin" />
          ) : (
            <Check />
          )}{' '}
          {isEditMode ? t('form.update') : t('form.save')}
        </Button>
      </div>
    </>
  )

  return (
    <>
      <div className="flex justify-between items-center mt-8">{buttons}</div>
      <div
        className={cn(
          'fixed flex justify-between items-center bg-background left-0 w-full h-15 z-30 shadow-md px-3 transition-all ',
          isChanged
            ? 'top-0 dark:border-b dark:border-neutral-800'
            : '-top-15 shadow-none',
        )}
      >
        {buttons}
      </div>
    </>
  )
}
