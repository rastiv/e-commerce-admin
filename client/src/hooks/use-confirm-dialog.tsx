import { useState } from 'react'
import { DialogDescription } from '@radix-ui/react-dialog'
import type { JSX } from 'react'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

type ConfirmOptions = {
  title?: string
  description?: string | JSX.Element
  confirmText?: string
  cancelText?: string
  variant?: 'default' | 'destructive'
}

export function useConfirmDialog() {
  const [open, setOpen] = useState(false)
  const [options, setOptions] = useState<ConfirmOptions>({})
  const [resolve, setResolve] = useState<(result: boolean) => void>()

  const confirm = (opts: ConfirmOptions = {}) =>
    new Promise<boolean>((res) => {
      setOptions(opts)
      setOpen(true)
      setResolve(() => res)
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
          <DialogTitle>{options.title || 'Are you sure?'}</DialogTitle>
          {options.description && (
            <DialogDescription className="py-4">
              {options.description}
            </DialogDescription>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={handleCancel}>
            {options.cancelText || 'Cancel'}
          </Button>
          <Button
            variant={options.variant ?? 'default'}
            onClick={handleConfirm}
          >
            {options.confirmText || 'Yes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  return { dialog, confirm }
}
