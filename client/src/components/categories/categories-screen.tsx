import { useEffect, useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { monitorForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { reorder } from '@atlaskit/pragmatic-drag-and-drop/reorder'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import { getReorderDestinationIndex } from '@atlaskit/pragmatic-drag-and-drop-hitbox/util/get-reorder-destination-index'
import { Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import {
  categoriesQueryOptions,
  deleteCategory,
  reorderCategories,
} from '@/api/categories'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { CategoryRow, isCategoryDragData } from './category-row'
import {
  buildCategoryTree,
  filterCategoryTree,
  reorderLevel,
} from './category-tree'
import { useListLanguage } from './use-category-data'
import type { Category } from '@/types/category'

// The categories as a tree of two levels, each level in its own order,
// with the names in the interface language. There are few enough to show
// them all, so the search filters the tree as it is typed, keeping the main
// category of each match. A category is dragged by its handle within its
// level, or moved with its menu, which also works with the keyboard.
export function CategoriesScreen() {
  const { t } = useTranslation(['categories', 'common'])
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  const lang = useListLanguage()
  const { queryKey } = categoriesQueryOptions(lang)
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions(lang))
  const [query, setQuery] = useState('')
  // The main categories whose subcategories are hidden
  const [collapsed, setCollapsed] = useState<ReadonlySet<number>>(new Set())

  const permissions = {
    canAdd: hasPermission(PERMISSIONS.ADD_CATEGORY),
    canEdit: hasPermission(PERMISSIONS.EDIT_CATEGORY),
    canDelete: hasPermission(PERMISSIONS.DELETE_CATEGORY),
  }

  const tree = useMemo(() => buildCategoryTree(categories), [categories])
  const shown = filterCategoryTree(tree, query, lang)
  const isSearching = query.trim() !== ''

  // A category's level: the main categories, or a main category's
  // subcategories, whatever the search shows
  const levelOf = (parentId: number | null) =>
    (parentId === null
      ? tree
      : (tree.find((main) => main.id === parentId)?.children ?? [])
    ).map((category) => category.id)

  // The new order shows at once, and goes back if the API refuses it
  const { mutate: saveOrder } = useMutation({
    mutationFn: reorderCategories,
    onMutate: async ({ ids }) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData(queryKey)
      if (previous)
        queryClient.setQueryData(queryKey, reorderLevel(previous, ids))
      return { previous }
    },
    onError: (err, _order, context) => {
      queryClient.setQueryData(queryKey, context?.previous)
      toast.error(t('toast.reorderFailed', { message: apiErrorMessage(err) }))
    },
    // The lists in the other languages have the old order
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
  })

  const move = (
    parentId: number | null,
    startIndex: number,
    finishIndex: number,
  ) => {
    const level = levelOf(parentId)
    if (startIndex === finishIndex || finishIndex < 0) return
    if (finishIndex >= level.length) return
    saveOrder({
      parentId,
      ids: reorder({ list: level, startIndex, finishIndex }),
    })
  }

  // A row dropped on another row of its level
  useEffect(
    () =>
      monitorForElements({
        canMonitor: ({ source }) => isCategoryDragData(source.data),
        onDrop: ({ source, location }) => {
          // The innermost row that takes the drop, or none when dropped
          // outside its level
          const target = location.current.dropTargets.at(0)
          if (
            !target ||
            !isCategoryDragData(source.data) ||
            !isCategoryDragData(target.data) ||
            source.data.parentId !== target.data.parentId
          ) {
            return
          }
          const { parentId } = source.data
          const level = levelOf(parentId)
          const startIndex = level.indexOf(source.data.id)
          move(
            parentId,
            startIndex,
            getReorderDestinationIndex({
              startIndex,
              indexOfTarget: level.indexOf(target.data.id),
              closestEdgeOfTarget: extractClosestEdge(target.data),
              axis: 'vertical',
            }),
          )
        },
      }),
    [tree],
  )

  const toggle = (id: number) => {
    setCollapsed((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  const { mutate: remove } = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => toast.success(t('toast.deleted')),
    onError: (err) => {
      toast.error(t('toast.deleteFailed', { message: apiErrorMessage(err) }))
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['categories'] }),
        queryClient.invalidateQueries({ queryKey: ['languages'] }),
      ]),
  })

  const handleDelete = async (category: Category) => {
    // The API refuses it too: its subcategories would be left without a
    // parent. A dialog, as the reason needs reading, and there is nothing
    // to confirm.
    if (category.childCount > 0) {
      await confirm({
        title: t('cannotDelete.title'),
        description: (
          <>
            <strong className="block font-semibold">{category.name}</strong>
            {t('cannotDelete.description', { count: category.childCount })}
          </>
        ),
        confirmText: t('common:dialog.ok'),
        hideCancel: true,
      })
      return
    }
    const confirmed = await confirm({
      title: t('delete.title'),
      description: (
        <>
          {t('delete.description')}
          <strong className="block font-semibold">{category.name}</strong>
        </>
      ),
      cancelText: t('common:dialog.cancel'),
      confirmText: t('common:dialog.delete'),
      variant: 'destructive',
    })
    if (confirmed) remove(category.id)
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h3 className="text-2xl font-semibold">{t('title')}</h3>
        {permissions.canAdd && (
          <Button
            nativeButton={false}
            render={<Link to="/categories/create" />}
          >
            <Plus className="h-4 w-4" /> {t('create')}
          </Button>
        )}
      </div>

      {permissions.canEdit && (
        <p className="text-muted-foreground text-sm mb-4">{t('reorderHint')}</p>
      )}

      <div className="relative mb-4">
        <Search
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('common:table.search')}
          aria-label={t('search')}
          className="pl-9"
        />
      </div>

      {shown.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center">
          {isSearching ? t('noMatches') : t('empty')}
        </p>
      ) : (
        <ul
          aria-label={t('title')}
          className="divide-y overflow-hidden rounded-lg border"
        >
          {shown.map((main) => {
            // A search shows every match
            const expanded = isSearching || !collapsed.has(main.id)
            const hasChildren = main.children.length > 0
            const mains = levelOf(null)
            const index = mains.indexOf(main.id)
            const children = levelOf(main.id)
            return (
              <CategoryRow
                key={main.id}
                category={main}
                // Not while a search hides part of the level
                canDrag={permissions.canEdit && !isSearching}
                isFirst={index === 0}
                isLast={index === mains.length - 1}
                onMove={(offset) => move(null, index, index + offset)}
                expanded={expanded}
                onToggle={
                  hasChildren && !isSearching
                    ? () => toggle(main.id)
                    : undefined
                }
                onDelete={() => handleDelete(main)}
                {...permissions}
              >
                {hasChildren &&
                  main.children.map((child) => {
                    const childIndex = children.indexOf(child.id)
                    return (
                      <CategoryRow
                        key={child.id}
                        category={child}
                        canDrag={permissions.canEdit && !isSearching}
                        isFirst={childIndex === 0}
                        isLast={childIndex === children.length - 1}
                        onMove={(offset) =>
                          move(main.id, childIndex, childIndex + offset)
                        }
                        onDelete={() => handleDelete(child)}
                        {...permissions}
                      />
                    )
                  })}
              </CategoryRow>
            )
          })}
        </ul>
      )}
      {confirmDialog}
    </div>
  )
}
