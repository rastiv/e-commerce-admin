import { useEffect, useRef, useState } from 'react'
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form'
import { monitorForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import { getReorderDestinationIndex } from '@atlaskit/pragmatic-drag-and-drop-hitbox/util/get-reorder-destination-index'
import { ImagePlus, LoaderCircleIcon } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { IMAGE_TYPES, MAX_IMAGES } from 'shopdesk-shared/images'
import { uploadProductImage } from '@/api/products'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { prepareImage } from '@/lib/prepare-image'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { ProductImageCard, isImageDragData } from './product-image-card'
import { ProductImageEditor } from './product-image-editor'
import { colorsOf } from './variant-rows'
import type { DragEvent } from 'react'
import type { ProductFormType } from '@/schemas/product-form'

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes('Files')

// The product's images in their order, the main one first. A file is
// uploaded as soon as it is chosen, and becomes the product's when the form
// is saved. One that is not saved is deleted with the nightly restore.
export function ProductImagesField({
  uploading,
  onUploadingChange,
}: {
  // How many files are on their way
  uploading: number
  onUploadingChange: (change: (count: number) => number) => void
}) {
  const { t } = useTranslation('products')
  const apiErrorMessage = useApiErrorMessage()
  const input = useRef<HTMLInputElement>(null)
  const [isOver, setIsOver] = useState(false)
  const { control, getValues } = useFormContext<ProductFormType>()
  // The images have a key of their own, so React's keys go elsewhere
  const { fields, append, move, remove, update } = useFieldArray({
    control,
    name: 'images',
    keyName: 'fieldId',
  })
  const colors = colorsOf(useWatch({ control, name: 'variants' }))
  const free = MAX_IMAGES - fields.length - uploading

  const upload = async (files: Array<File>) => {
    if (files.length > free) {
      toast.error(t('images.tooMany', { count: MAX_IMAGES }))
    }
    const accepted = files.slice(0, Math.max(free, 0))
    onUploadingChange((count) => count + accepted.length)
    // One after another, which keeps their order
    for (const file of accepted) {
      try {
        const image = await uploadProductImage(await prepareImage(file))
        append({ ...image, color: null }, { shouldFocus: false })
      } catch (error) {
        toast.error(
          t('images.uploadFailed', {
            name: file.name,
            message: apiErrorMessage(error),
          }),
        )
      } finally {
        onUploadingChange((count) => count - 1)
      }
    }
  }

  // The image in the editor. It stays set while the dialog closes.
  const [editor, setEditor] = useState<{
    open: boolean
    key?: string
    url?: string
  }>({ open: false })
  const closeEditor = () =>
    setEditor((current) => ({ ...current, open: false }))

  // The edited image is a new file in the place of the old one, which stays
  // as it was until the form is saved, so the change can be discarded
  const saveEdited = async (edited: Blob) => {
    try {
      // A browser that cannot write WebP gives another kind
      const file =
        edited.type === 'image/webp' ? edited : await prepareImage(edited)
      const image = await uploadProductImage(file)
      const current = getValues('images')
      const index = current.findIndex(({ key }) => key === editor.key)
      if (index >= 0) {
        update(index, { ...image, color: current[index].color })
      }
      closeEditor()
    } catch (error) {
      // The editor stays open, with the changes
      toast.error(t('images.editFailed', { message: apiErrorMessage(error) }))
    }
  }

  // An image dropped on another one
  useEffect(
    () =>
      monitorForElements({
        canMonitor: ({ source }) => isImageDragData(source.data),
        onDrop: ({ source, location }) => {
          const target = location.current.dropTargets.at(0)
          if (
            !target ||
            !isImageDragData(source.data) ||
            !isImageDragData(target.data)
          ) {
            return
          }
          const keys = getValues('images').map(({ key }) => key)
          const startIndex = keys.indexOf(source.data.key)
          const finishIndex = getReorderDestinationIndex({
            startIndex,
            indexOfTarget: keys.indexOf(target.data.key),
            closestEdgeOfTarget: extractClosestEdge(target.data),
            axis: 'horizontal',
          })
          if (finishIndex !== startIndex) move(startIndex, finishIndex)
        },
      }),
    [getValues, move],
  )

  return (
    <div className="space-y-4">
      <div
        onDragOver={(event) => {
          if (!hasFiles(event)) return
          // Lets the files be dropped here
          event.preventDefault()
          setIsOver(true)
        }}
        onDragLeave={() => setIsOver(false)}
        onDrop={(event) => {
          if (!hasFiles(event)) return
          event.preventDefault()
          setIsOver(false)
          void upload([...event.dataTransfer.files])
        }}
        className={cn(
          'flex flex-col items-center gap-3 rounded-lg border border-dashed px-4 py-8 text-center text-sm',
          isOver && 'border-brand bg-accent/50',
        )}
      >
        <Button
          type="button"
          variant="outline"
          disabled={free <= 0}
          onClick={() => input.current?.click()}
        >
          <ImagePlus />
          {t('images.add')}
        </Button>
        <p className="text-muted-foreground">
          {t('images.hint', { count: MAX_IMAGES })}
        </p>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={IMAGE_TYPES.join(',')}
          aria-label={t('images.add')}
          onChange={(event) => {
            void upload([...(event.target.files ?? [])])
            // So the same file can be chosen again
            event.target.value = ''
          }}
        />
      </div>

      {(fields.length > 0 || uploading > 0) && (
        <ol
          aria-label={t('images.label')}
          className="grid grid-cols-2 gap-4 sm:grid-cols-3"
        >
          {fields.map(({ fieldId, ...image }, index) => (
            <ProductImageCard
              key={fieldId}
              image={image}
              index={index}
              count={fields.length}
              colors={colors}
              onEdit={() =>
                setEditor({ open: true, key: image.key, url: image.url })
              }
              onMove={(to) => move(index, to)}
              onColorChange={(color) => update(index, { ...image, color })}
              onRemove={() => remove(index)}
            />
          ))}
          {Array.from({ length: uploading }, (_, index) => (
            <li
              key={index}
              className="bg-muted text-muted-foreground flex aspect-square items-center justify-center rounded-lg border"
            >
              <LoaderCircleIcon aria-hidden className="animate-spin" />
              <span className="sr-only">{t('images.uploading')}</span>
            </li>
          ))}
        </ol>
      )}

      <ProductImageEditor
        open={editor.open}
        image={editor.url}
        onClose={closeEditor}
        onSave={saveEdited}
      />
    </div>
  )
}
