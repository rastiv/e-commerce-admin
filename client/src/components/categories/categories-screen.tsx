import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { monitorForElements } from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { extractClosestEdge } from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge'
import { Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import {
  categoryLevelQueryOptions,
  categorySearchQueryOptions,
  deleteCategory,
  moveCategory,
} from '@/api/categories'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { useDebounce } from '@/hooks/use-debounce'
import { useListLanguage } from '@/hooks/use-list-language'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Spinner } from '../common/spinner'
import { CategoryLevel } from './category-level'
import { CategoryRow, isCategoryDragData } from './category-row'
import { loadedCategories, moveInPages } from './category-tree'
import type { Query } from '@tanstack/react-query'
import type { Category } from '@/types/category'
import type { CategoryPermissions } from './category-row'
import type { LevelMove } from './category-level'

// Where a move puts the category, without its id and level
const placeOf = (move: LevelMove) =>
  'beforeId' in move ? { beforeId: move.beforeId } : { afterId: move.afterId }

// The queries a move in a level changes: that level in every language, and
// the main category choices, which list the first main categories in order
const changedByMove = (parentId: number | null) => (query: Query) => {
  const [root, kind, params] = query.queryKey as [
    string,
    string,
    { parentId?: number | null },
  ]
  if (root !== 'categories') return false
  if (kind === 'level') return params.parentId === parentId
  return kind === 'options' && parentId === null
}

// The categories as a tree of two levels, each level in its own order,
// with the names in the interface language. A shop may have thousands, so
// the tree loads the main categories a part at a time, a main category's
// subcategories once it is opened, and searches on the server. A category
// is dragged by its handle within its level, or moved with its menu, which
// also works with the keyboard.
export function CategoriesScreen() {
  const { t } = useTranslation(['categories', 'common'])
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  const lang = useListLanguage()
  const [search, setSearch] = useState('')
  const q = useDebounce(search.trim(), 300)
  // The main categories whose subcategories show
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())

  const permissions: CategoryPermissions = {
    canAdd: hasPermission(PERMISSIONS.ADD_CATEGORY),
    canEdit: hasPermission(PERMISSIONS.EDIT_CATEGORY),
    canDelete: hasPermission(PERMISSIONS.DELETE_CATEGORY),
  }

  const toggle = (id: number) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  // The new place shows at once, and goes back if the API refuses it
  const { mutate: saveMove } = useMutation({
    mutationFn: ({ parentId: _parentId, ...move }: LevelMove) =>
      moveCategory(move),
    onMutate: async (move) => {
      const { queryKey } = categoryLevelQueryOptions(lang, move.parentId)
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData(queryKey)
      const next = previous && moveInPages(previous, move.id, placeOf(move))
      if (next) queryClient.setQueryData(queryKey, next)
      return { queryKey, previous }
    },
    onError: (err, _move, context) => {
      if (context) queryClient.setQueryData(context.queryKey, context.previous)
      toast.error(t('toast.reorderFailed', { message: apiErrorMessage(err) }))
    },
    onSettled: (_data, _err, move) =>
      queryClient.invalidateQueries({
        predicate: changedByMove(move.parentId),
      }),
  })

  // Only a move that changes the order goes to the API
  const move = (levelMove: LevelMove) => {
    const data = queryClient.getQueryData(
      categoryLevelQueryOptions(lang, levelMove.parentId).queryKey,
    )
    if (data && !moveInPages(data, levelMove.id, placeOf(levelMove))) return
    saveMove(levelMove)
  }

  // A row dropped on another row of its level goes before or after it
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
          const { id, parentId } = source.data
          move(
            extractClosestEdge(target.data) === 'top'
              ? { id, parentId, beforeId: target.data.id }
              : { id, parentId, afterId: target.data.id },
          )
        },
      }),
    [lang],
  )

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
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('common:table.search')}
          aria-label={t('search')}
          className="pl-9"
        />
      </div>

      {q ? (
        <SearchResults
          lang={lang}
          q={q}
          onDelete={handleDelete}
          {...permissions}
        />
      ) : (
        <ul
          aria-label={t('title')}
          className="divide-y overflow-hidden rounded-lg border"
        >
          <CategoryLevel
            lang={lang}
            parentId={null}
            expanded={expanded}
            onToggle={toggle}
            onMove={move}
            onDelete={handleDelete}
            {...permissions}
          />
        </ul>
      )}
      {confirmDialog}
    </div>
  )
}

type SearchResultsProps = CategoryPermissions & {
  lang: string
  q: string
  onDelete: (category: Category) => void
}

// The matches of every level as one list, by name, each subcategory with
// its main category. They cannot be moved here, as the levels are mixed.
function SearchResults({
  lang,
  q,
  onDelete,
  ...permissions
}: SearchResultsProps) {
  const { t } = useTranslation('categories')
  const query = useInfiniteQuery({
    ...categorySearchQueryOptions(lang, q),
    // The last results stay while the next ones load
    placeholderData: keepPreviousData,
  })
  const categories = loadedCategories(query.data)

  // A failed refresh keeps the results it had
  if (!query.data) {
    return query.isError ? (
      <p className="text-destructive py-8 text-center">{t('loadFailed')}</p>
    ) : (
      <div className="flex justify-center py-8">
        <Spinner size={24} />
      </div>
    )
  }
  if (categories.length === 0) {
    return (
      <p className="text-muted-foreground py-8 text-center">{t('noMatches')}</p>
    )
  }

  const total = query.data.pages.at(-1)?.total ?? categories.length

  return (
    <ul
      aria-label={t('results')}
      aria-busy={query.isFetching}
      className="divide-y overflow-hidden rounded-lg border"
    >
      {categories.map((category) => (
        <CategoryRow
          key={category.id}
          category={category}
          canDrag={false}
          canMove={false}
          isFirst
          isLast
          flat
          onMove={() => undefined}
          onDelete={() => onDelete(category)}
          {...permissions}
        />
      ))}
      {query.hasNextPage && (
        <li className="py-1 pl-4">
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
    </ul>
  )
}
