import { Link } from '@tanstack/react-router'
import { ChevronRight, Ellipsis, Pencil, Plus, Trash } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useLabels } from '@/hooks/use-labels'
import { cn } from '@/lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import type { ReactNode } from 'react'
import type { Category } from '@/types/category'

export type CategoryPermissions = {
  canAdd: boolean
  canEdit: boolean
  canDelete: boolean
}

type CategoryRowProps = CategoryPermissions & {
  category: Category
  // Only for a main category with subcategories: whether they show
  expanded?: boolean
  onToggle?: () => void
  onDelete: () => void
  // The subcategories, nested under the row
  children?: ReactNode
}

// One category in the tree: its name, the languages it has no translation
// in, its description, and its menu
export function CategoryRow({
  category,
  expanded,
  onToggle,
  onDelete,
  canAdd,
  canEdit,
  canDelete,
  children,
}: CategoryRowProps) {
  const { t } = useTranslation(['categories', 'common'])
  const { languageLabel } = useLabels()
  const isMain = category.parentId === null
  const childrenId = `category-${category.id}-children`
  const showMenu = canEdit || canDelete || (isMain && canAdd)

  return (
    <li>
      <div
        className={cn(
          'flex items-center gap-2 py-2 pr-3',
          isMain ? 'pl-2' : 'pl-11',
        )}
      >
        {isMain &&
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
            {canEdit ? (
              <Link
                to="/categories/$categoryId"
                params={{ categoryId: String(category.id) }}
                className={cn('hover:underline', isMain && 'font-medium')}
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
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  className="data-popup-open:bg-muted text-muted-foreground flex size-8 shrink-0"
                  size="icon"
                />
              }
            >
              <Ellipsis />
              <span className="sr-only">
                {t('actions.menu', { name: category.name })}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canEdit && (
                <DropdownMenuLinkItem
                  render={
                    <Link
                      to="/categories/$categoryId"
                      params={{ categoryId: String(category.id) }}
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
                    <Link
                      to="/categories/create"
                      search={{ parentId: category.id }}
                    />
                  }
                >
                  <Plus />
                  {t('actions.addSubcategory')}
                </DropdownMenuLinkItem>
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
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {children && (
        <ul
          id={childrenId}
          hidden={expanded === false}
          className="border-t divide-y"
        >
          {children}
        </ul>
      )}
    </li>
  )
}
