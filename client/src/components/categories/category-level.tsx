import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { categoryLevelQueryOptions } from '@/api/categories'
import { cn } from '@/lib/utils'
import { Button } from '../ui/button'
import { Spinner } from '../common/spinner'
import { useSortableList } from '../common/sortable'
import { CategoryRow, categoryDragType } from './category-row'
import { loadedCategories } from './category-tree'
import type { CategoryMove } from '@/api/categories'
import type { Category } from '@/types/category'
import type { CategoryPermissions } from './category-row'

export type LevelMove = CategoryMove & { parentId: number | null }

type CategoryLevelProps = CategoryPermissions & {
  lang: string
  // null for the main categories
  parentId: number | null
  // The main categories whose subcategories show
  expanded: ReadonlySet<number>
  onToggle: (id: number) => void
  onMove: (move: LevelMove) => void
  onDelete: (category: Category) => void
}

// The rows of one level, loaded a part at a time, with "Show more" while
// some are not loaded. A main category loads its subcategories, as a level
// of its own, only once it is opened.
export function CategoryLevel({
  lang,
  parentId,
  expanded,
  onToggle,
  onMove,
  onDelete,
  ...permissions
}: CategoryLevelProps) {
  const { t } = useTranslation('categories')
  const query = useInfiniteQuery(categoryLevelQueryOptions(lang, parentId))
  const categories = loadedCategories(query.data)
  const isMainLevel = parentId === null
  // A move names the category it goes before or after, as the level may not
  // be loaded whole
  const move = (startIndex: number, finishIndex: number) => {
    // at() would count a negative one from the end
    if (startIndex === finishIndex || finishIndex < 0) return
    const moving = categories.at(startIndex)
    const neighbour = categories.at(finishIndex)
    if (!moving || !neighbour) return
    onMove(
      finishIndex < startIndex
        ? { id: moving.id, parentId, beforeId: neighbour.id }
        : { id: moving.id, parentId, afterId: neighbour.id },
    )
  }
  useSortableList(
    categoryDragType(parentId),
    categories.map(({ id }) => id),
    move,
  )
  // Lined up with the rows of the level
  const padding = isMainLevel ? 'pl-4' : 'pl-11'

  // A failed refresh keeps the rows it had, so only a level with no rows
  // shows the error
  if (!query.data) {
    if (query.isError) {
      return (
        <li className={cn('flex items-center gap-2 py-2 text-sm', padding)}>
          <span className="text-destructive">{t('loadFailed')}</span>
          <Button variant="link" size="sm" onClick={() => query.refetch()}>
            {t('retry')}
          </Button>
        </li>
      )
    }
    return (
      <li className={cn('flex items-center gap-2 py-2 text-sm', padding)}>
        <Spinner size={16} />
        <span className="text-muted-foreground">{t('loading')}</span>
      </li>
    )
  }
  if (isMainLevel && categories.length === 0) {
    return (
      <li className="text-muted-foreground py-8 text-center">{t('empty')}</li>
    )
  }

  const total = query.data.pages.at(-1)?.total ?? categories.length

  return (
    <>
      {categories.map((category, index) => {
        const isOpen = isMainLevel && expanded.has(category.id)
        const hasChildren = isMainLevel && category.childCount > 0
        return (
          <CategoryRow
            key={category.id}
            category={category}
            canDrag={permissions.canEdit}
            canMove
            isFirst={index === 0}
            // The next one may not be loaded yet
            isLast={index === categories.length - 1}
            expanded={isOpen}
            onToggle={hasChildren ? () => onToggle(category.id) : undefined}
            onMove={(offset) => move(index, index + offset)}
            onDelete={() => onDelete(category)}
            {...permissions}
          >
            {isOpen && (
              <CategoryLevel
                lang={lang}
                parentId={category.id}
                expanded={expanded}
                onToggle={onToggle}
                onMove={onMove}
                onDelete={onDelete}
                {...permissions}
              />
            )}
          </CategoryRow>
        )
      })}
      {query.hasNextPage && (
        <li className={cn('py-1', padding)}>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            disabled={query.isFetchingNextPage}
            onClick={() => query.fetchNextPage()}
          >
            {query.isFetchingNextPage && <Spinner size={14} />}
            {t('showMore', { count: total - categories.length })}
          </Button>
        </li>
      )}
    </>
  )
}
