import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import type { JSX, ReactNode } from 'react'

type ConfirmOptions = {
  title?: string
  description?: string | JSX.Element
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
  // Only the confirm button, for a message that needs no choice
  hideCancel?: boolean
}

export function useConfirmDialog() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<ConfirmOptions>({})
  const [resolve, setResolve] = useState<(result: boolean) => void>()

  const confirm = (opts: ConfirmOptions = {}) =>
    new Promise<boolean>((res) => {
      setOptions(opts)
      setOpen(true)
      setResolve(() => res)
    })

  // Asks before an item is deleted, with its name in bold
  const confirmDelete = ({
    title,
    description,
    name,
  }: {
    title: string
    description?: string
    name: ReactNode
  }) =>
    confirm({
      title,
      description: (
        <>
          {description}
          <strong className="block font-semibold">{name}</strong>
        </>
      ),
      confirmText: t('dialog.delete'),
      variant: 'destructive',
    })

  // Says why something cannot be done. A dialog and not a toast, as the
  // reason needs reading, and there is nothing to confirm.
  const explain = (title: string, description: string | JSX.Element) =>
    confirm({
      title,
      description,
      confirmText: t('dialog.ok'),
      hideCancel: true,
    })

  const handleConfirm = () => {
    setOpen(false)
    resolve?.(true)
  }

  const handleCancel = () => {
    setOpen(false)
    resolve?.(false)
  }

  const dialog = (
    <Dialog open={open} onOpenChange={handleCancel}>
      <DialogContent className="w-sm">
        <DialogHeader>
          <DialogTitle>{options.title || t('dialog.confirmTitle')}</DialogTitle>
          {options.description && (
            <DialogDescription className="py-4">
              {options.description}
            </DialogDescription>
          )}
        </DialogHeader>
        <DialogFooter>
          {!options.hideCancel && (
            <Button variant="outline" onClick={handleCancel}>
              {options.cancelText || t('dialog.cancel')}
            </Button>
          )}
          <Button
            variant={options.variant ?? 'default'}
            onClick={handleConfirm}
          >
            {options.confirmText || t('dialog.yes')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  return { dialog, confirm, confirmDelete, explain }
}
