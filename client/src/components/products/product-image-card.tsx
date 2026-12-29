import { useEffect, useRef, useState } from 'react'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine'
import {
  draggable,
  dropTargetForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { attachClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import {
  ArrowLeft,
  ArrowRight,
  Ellipsis,
  Pencil,
  Star,
  Trash,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { cn } from '@/lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select'
import type { Edge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/types'
import type { Color } from '@/lib/colors'

const ALL = 'all'

// What a dragged image carries, so a drop can tell it from anything else
export type ImageDragData = { type: 'product-image'; key: string }

export const isImageDragData = (
  data: Record<string | symbol, unknown>,
): data is ImageDragData =>
  data.type === 'product-image' && typeof data.key === 'string'

type ProductImageCardProps = {
  image: { key: string; url: string; color: Color | null }
  index: number
  count: number
  // The colors the product comes in
  colors: Array<Color>
  onEdit: () => void
  onMove: (to: number) => void
  onColorChange: (color: Color | null) => void
  onRemove: () => void
}

// One image, dragged by itself or moved with its menu, which also works with
// the keyboard and on a phone
export function ProductImageCard({
  image,
  index,
  count,
  colors,
  onEdit,
  onMove,
  onColorChange,
  onRemove,
}: ProductImageCardProps) {
  const { t } = useTranslation('products')
  const { colorLabel } = useLabels()
  const ref = useRef<HTMLLIElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  // The side of this image that a dragged one would be dropped at
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null)
  const { key } = image

  useEffect(() => {
    const element = ref.current
    const dragHandle = imageRef.current
    if (!element || !dragHandle) return
    const data: ImageDragData = { type: 'product-image', key }
    return combine(
      draggable({
        element,
        dragHandle,
        getInitialData: () => data,
        onDragStart: () => setIsDragging(true),
        onDrop: () => setIsDragging(false),
      }),
      dropTargetForElements({
        element,
        canDrop: ({ source }) =>
          isImageDragData(source.data) && source.data.key !== key,
        getData: ({ input, element: target }) =>
          attachClosestEdge(data, {
            input,
            element: target,
            allowedEdges: ['left', 'right'],
          }),
        onDrag: ({ self }) => setClosestEdge(extractClosestEdge(self.data)),
        onDragLeave: () => setClosestEdge(null),
        onDrop: () => setClosestEdge(null),
      }),
    )
  }, [key])

  const name = t('images.name', { number: index + 1 })
  const options = [
    { value: ALL, label: t('images.allColors') },
    ...colors.map((color) => ({ value: color, label: colorLabel(color) })),
  ]
  // One of a color that has been taken out shows as of the whole product,
  // which is how the API then saves it
  const color = colors.find((item) => item === image.color) ?? null

  return (
    <li
      ref={ref}
      aria-label={name}
      className={cn('relative space-y-2', isDragging && 'opacity-40')}
    >
      {closestEdge && (
        <div
          aria-hidden
          className={cn(
            'bg-brand absolute inset-y-0 z-10 w-0.5',
            closestEdge === 'left' ? '-left-2' : '-right-2',
          )}
        />
      )}
      <div className="bg-muted relative overflow-hidden rounded-lg border">
        <img
          ref={imageRef}
          src={image.url}
          alt={name}
          // A browser drags an image by itself, and the card would not move
          draggable={false}
          className="aspect-square w-full cursor-grab object-contain active:cursor-grabbing"
        />
        {index === 0 && (
          <Badge variant="secondary" className="absolute top-2 left-2">
            {t('images.main')}
          </Badge>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="absolute top-2 right-2 size-7"
              />
            }
          >
            <Ellipsis />
            <span className="sr-only">{t('images.menu', { name })}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}>
              <Pencil />
              {t('images.edit')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={index === 0} onClick={() => onMove(0)}>
              <Star />
              {t('images.makeMain')}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={index === 0}
              onClick={() => onMove(index - 1)}
            >
              <ArrowLeft />
              {t('images.moveEarlier')}
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={index === count - 1}
              onClick={() => onMove(index + 1)}
            >
              <ArrowRight />
              {t('images.moveLater')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={onRemove}>
              <Trash />
              {t('images.remove')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {colors.length > 0 && (
        <Select
          items={options}
          value={color ?? ALL}
          onValueChange={(value) =>
            onColorChange(colors.find((item) => item === value) ?? null)
          }
        >
          <SelectTrigger
            aria-label={t('images.colorOf', { name })}
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </li>
  )
}
