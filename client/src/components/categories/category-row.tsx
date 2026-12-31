import { Link } from '@tanstack/react-router'
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Pencil,
  Plus,
  Trash,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { TABLE_LINK } from '@/lib/table-features'
import { cn } from '@/lib/utils'
import { RowMenu } from '../common/row-menu'
import { DragHandle, DropLine, useSortableRow } from '../common/sortable'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu'
import type { ReactNode } from 'react'
import type { Category } from '@/types/category'

// The rows of one level, which a row can be dragged within
export const categoryDragType = (parentId: number | null) =>
  `category-${parentId ?? 'main'}`

export type CategoryPermissions = {
  canAdd: boolean
  canEdit: boolean
  canDelete: boolean
}

type CategoryRowProps = CategoryPermissions & {
  category: Category
  // Whether it can be dragged, or moved with its menu: not in search
  // results, which mix the levels
  canDrag: boolean
  canMove: boolean
  // Its place among the loaded categories of its level, for Move up and
  // Move down
  isFirst: boolean
  isLast: boolean
  // In search results, a flat list: no indent and no toggle, and a
  // subcategory's main category before its name
  flat?: boolean
  // Only for a main category with subcategories: whether they show
  expanded?: boolean
  onToggle?: () => void
  onMove: (offset: -1 | 1) => void
  onDelete: () => void
  // The subcategories, nested under the row while it is open
  children?: ReactNode
}

// One category in the tree: its name, the languages it has no translation
// in, its description, and its menu. A main category is dragged with its
// subcategories.
export function CategoryRow({
  category,
  canDrag,
  canMove,
  isFirst,
  isLast,
  flat = false,
  expanded,
  onToggle,
  onMove,
  onDelete,
  canAdd,
  canEdit,
  canDelete,
  children,
}: CategoryRowProps) {
  const { t } = useTranslation(['categories', 'common'])
  const { languageLabel } = useLabels()
  const { id, parentId } = category
  const isMain = parentId === null
  const childrenId = `category-${id}-children`
  const showMenu = canEdit || canDelete || (isMain && canAdd)
  const { rowRef, handleRef, isDragging, closestEdge } = useSortableRow({
    type: categoryDragType(parentId),
    id,
    canDrag,
  })

  return (
    <li ref={rowRef} className={cn('relative', isDragging && 'opacity-40')}>
      <DropLine edge={closestEdge} />

      <div
        className={cn(
          'bg-background flex items-center gap-2 py-2 pr-3',
          isMain || flat ? 'pl-2' : 'pl-11',
        )}
      >
        {canEdit && (
          <DragHandle
            ref={handleRef}
            label={t('actions.dragHandle', { name: category.name })}
            // Kept in place, so the rows stay lined up during a search
            className={cn(!canDrag && 'invisible')}
          />
        )}

        {isMain &&
          !flat &&
          (onToggle ? (
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground size-7"
              aria-expanded={expanded}
              aria-controls={childrenId}
              aria-label={t('actions.toggle', { name: category.name })}
              onClick={onToggle}
            >
              <ChevronRight
                className={cn('transition-transform', expanded && 'rotate-90')}
              />
            </Button>
          ) : (
            // Lines up with the rows that have a toggle
            <span aria-hidden className="size-7 shrink-0" />
          ))}

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {flat && category.parent && (
              <span className="text-muted-foreground">
                {category.parent.name}
                <ChevronRight aria-hidden className="ml-1 inline size-3.5" />
              </span>
            )}
            {canEdit ? (
              <Link
                to="/categories/$categoryId"
                params={{ categoryId: String(id) }}
                className={cn(TABLE_LINK, isMain && 'font-medium')}
              >
                {category.name}
              </Link>
            ) : (
              <span className={cn(isMain && 'font-medium')}>
                {category.name}
              </span>
            )}
            {category.missingLanguages.map((code) => (
              <Badge
                key={code}
                variant="outline"
                className="text-amber-700 dark:text-amber-400"
              >
                {t('missing', { language: languageLabel(code) })}
              </Badge>
            ))}
          </div>
          {category.description && (
            <p className="text-muted-foreground truncate text-sm">
              {category.description}
            </p>
          )}
        </div>

        {isMain && (
          <span className="text-muted-foreground hidden shrink-0 text-sm sm:inline">
            {t('subcategories', { count: category.childCount })}
          </span>
        )}

        {showMenu && (
          <RowMenu label={t('actions.menu', { name: category.name })}>
            {canEdit && (
              <DropdownMenuLinkItem
                render={
                  <Link
                    to="/categories/$categoryId"
                    params={{ categoryId: String(id) }}
                  />
                }
              >
                <Pencil />
                {t('actions.edit')}
              </DropdownMenuLinkItem>
            )}
            {isMain && canAdd && (
              <DropdownMenuLinkItem
                render={
                  <Link to="/categories/create" search={{ parentId: id }} />
                }
              >
                <Plus />
                {t('actions.addSubcategory')}
              </DropdownMenuLinkItem>
            )}
            {canEdit && canMove && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={isFirst} onClick={() => onMove(-1)}>
                  <ArrowUp />
                  {t('actions.moveUp')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={isLast} onClick={() => onMove(1)}>
                  <ArrowDown />
                  {t('actions.moveDown')}
                </DropdownMenuItem>
              </>
            )}
            {canDelete && (
              <>
                {(canEdit || (isMain && canAdd)) && <DropdownMenuSeparator />}
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  <Trash />
                  {t('actions.delete')}
                </DropdownMenuItem>
              </>
            )}
          </RowMenu>
        )}
      </div>

      {/* There while closed, as the toggle points to it */}
      {onToggle && (
        <ul id={childrenId} hidden={!expanded} className="border-t divide-y">
          {children}
        </ul>
      )}
    </li>
  )
}
