import { useEffect, useRef, useState } from 'react'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine'
import {
  draggable,
  dropTargetForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { attachClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import {
  ArrowDown,
  ArrowUp,
  Ellipsis,
  GripVertical,
  Pencil,
  Power,
  PowerOff,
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
import type { Edge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/types'
import type { CatalogLanguage } from '@/types/language'

// What a dragged row carries, so a drop can tell a language from anything
// else being dragged
export type LanguageDragData = { type: 'language'; code: string }

export const isLanguageDragData = (
  data: Record<string | symbol, unknown>,
): data is LanguageDragData =>
  data.type === 'language' && typeof data.code === 'string'

export type LanguageActions = {
  onEdit: () => void
  onMove: (offset: -1 | 1) => void
  onMakeDefault: () => void
  onSetActive: (isActive: boolean) => void
  onDelete: () => void
}

type LanguageListItemProps = {
  language: CatalogLanguage
  isFirst: boolean
  isLast: boolean
  canEdit: boolean
  canDelete: boolean
} & LanguageActions

export function LanguageListItem({
  language,
  isFirst,
  isLast,
  canEdit,
  canDelete,
  onEdit,
  onMove,
  onMakeDefault,
  onSetActive,
  onDelete,
}: LanguageListItemProps) {
  const { t } = useTranslation(['languages', 'common'])
  const { languageLabel } = useLabels()
  const { code, name, isDefault, isActive, translationCount } = language
  const rowRef = useRef<HTMLLIElement>(null)
  const handleRef = useRef<HTMLButtonElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  // The edge of this row that a dragged row would be dropped at
  const [closestEdge, setClosestEdge] = useState<Edge | null>(null)

  // Only a user who may edit can drag, by the handle
  useEffect(() => {
    const row = rowRef.current
    const handle = handleRef.current
    if (!canEdit || !row || !handle) return
    const data: LanguageDragData = { type: 'language', code }

    return combine(
      draggable({
        element: row,
        dragHandle: handle,
        getInitialData: () => data,
        onDragStart: () => setIsDragging(true),
        onDrop: () => setIsDragging(false),
      }),
      dropTargetForElements({
        element: row,
        canDrop: ({ source }) =>
          isLanguageDragData(source.data) && source.data.code !== code,
        getData: ({ input, element }) =>
          attachClosestEdge(data, {
            input,
            element,
            allowedEdges: ['top', 'bottom'],
          }),
        onDrag: ({ self }) => setClosestEdge(extractClosestEdge(self.data)),
        onDragLeave: () => setClosestEdge(null),
        onDrop: () => setClosestEdge(null),
      }),
    )
  }, [canEdit, code])

  const label = languageLabel(code)
  const showMenu = canEdit || (canDelete && !isDefault)

  return (
    <li
      ref={rowRef}
      className={cn(
        'relative flex items-center gap-3 px-3 py-2.5 bg-background',
        isDragging && 'opacity-40',
      )}
    >
      {closestEdge && (
        <div
          aria-hidden
          className={cn(
            'bg-brand absolute inset-x-0 z-10 h-0.5',
            closestEdge === 'top' ? '-top-px' : '-bottom-px',
          )}
        />
      )}

      {canEdit && (
        <button
          ref={handleRef}
          type="button"
          className="text-muted-foreground hover:text-foreground cursor-grab rounded-sm p-1 active:cursor-grabbing"
          aria-label={t('actions.dragHandle', { name: label })}
          // The menu moves a language with the keyboard
          tabIndex={-1}
        >
          <GripVertical className="size-4" />
        </button>
      )}

      <div
        className={cn(
          'flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1',
          !isActive && 'opacity-60',
        )}
      >
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{name}</span>
        <code className="text-muted-foreground text-xs">{code}</code>
        {isDefault && <Badge variant="secondary">{t('default')}</Badge>}
        {!isActive && <Badge variant="outline">{t('inactive')}</Badge>}
      </div>

      <span className="text-muted-foreground hidden text-sm sm:inline">
        {t('translations', { count: translationCount })}
      </span>

      {showMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                className="data-popup-open:bg-muted text-muted-foreground flex size-8"
                size="icon"
              />
            }
          >
            <Ellipsis />
            <span className="sr-only">
              {t('actions.menu', { name: label })}
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canEdit && (
              <>
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil />
                  {t('actions.edit')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={isFirst} onClick={() => onMove(-1)}>
                  <ArrowUp />
                  {t('actions.moveUp')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={isLast} onClick={() => onMove(1)}>
                  <ArrowDown />
                  {t('actions.moveDown')}
                </DropdownMenuItem>
                {!isDefault && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={onMakeDefault}>
                      <Star />
                      {t('actions.makeDefault')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onSetActive(!isActive)}>
                      {isActive ? <PowerOff /> : <Power />}
                      {isActive
                        ? t('actions.deactivate')
                        : t('actions.activate')}
                    </DropdownMenuItem>
                  </>
                )}
              </>
            )}
            {canDelete && !isDefault && (
              <>
                {canEdit && <DropdownMenuSeparator />}
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  <Trash />
                  {t('actions.delete')}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}
