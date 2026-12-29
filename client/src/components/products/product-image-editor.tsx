import { Suspense, lazy } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LoaderCircleIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/context/theme-context'
import { MAX_SIDE, loadImage } from '@/lib/prepare-image'
import { Button } from '../ui/button'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'

// Loaded only when an image is edited
const Pixedi = lazy(async () => ({ default: (await import('pixedi')).Pixedi }))

type ProductImageEditorProps = {
  open: boolean
  // The address of the image. Kept while the dialog closes.
  image: string | undefined
  onClose: () => void
  onSave: (image: Blob) => Promise<void>
}

// Pixedi in a dialog: crop, resize, flip, rotate, filters and shapes
export function ProductImageEditor({
  open,
  image,
  onClose,
  onSave,
}: ProductImageEditorProps) {
  const { t } = useTranslation(['products', 'common'])
  const { resolvedTheme } = useTheme()
  const { data: file, isError } = useQuery({
    queryKey: ['image-to-edit', image],
    queryFn: () => loadImage(image ?? ''),
    enabled: open && !!image,
    // The file at an address never changes, and a new one would restart the
    // editor and lose the changes
    staleTime: Infinity,
    gcTime: 0,
  })
  const spinner = (
    <div className="flex h-full items-center justify-center">
      <LoaderCircleIcon className="text-muted-foreground animate-spin" />
    </div>
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
      // A click next to the editor would lose the changes
      disablePointerDismissal
    >
      <DialogContent
        showCloseButton={false}
        className="block h-[calc(100dvh-2rem)] overflow-hidden p-0 sm:max-w-5xl"
      >
        <DialogTitle className="sr-only">{t('images.editTitle')}</DialogTitle>
        {isError && (
          <div className="flex h-full flex-col items-center justify-center gap-4">
            <p>{t('imageEditor.msgFailedToLoadImage')}</p>
            <Button variant="outline" onClick={onClose}>
              {t('common:a11y.close')}
            </Button>
          </div>
        )}
        {!isError && !file && spinner}
        <Suspense fallback={spinner}>
          {file && (
            <Pixedi
              image={file}
              theme={resolvedTheme}
              translations={t('imageEditor', { returnObjects: true })}
              settings={{ saveAsWEBP: true, maxImageSize: MAX_SIDE }}
              onBack={onClose}
              // A Blob, as exportAs is left at its default
              onSave={(edited) => onSave(edited as Blob)}
            />
          )}
        </Suspense>
      </DialogContent>
    </Dialog>
  )
}
