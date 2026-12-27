import { useMemo, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { Plus, Search } from 'lucide-react'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/context/auth-context'
import { PERMISSIONS } from '@/lib/roles'
import { categoriesQueryOptions, deleteCategory } from '@/api/categories'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useConfirmDialog } from '@/hooks/use-confirm-dialog'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { CategoryRow } from './category-row'
import { buildCategoryTree, filterCategoryTree } from './category-tree'
import { useListLanguage } from './use-category-data'
import type { Category } from '@/types/category'

// The categories as a tree of two levels, sorted by name in the interface
// language. There are few enough to show them all, so the search filters
// the tree as it is typed, keeping the main category of each match.
export function CategoriesScreen() {
  const { t } = useTranslation(['categories', 'common'])
  const { hasPermission } = useAuth()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { dialog: confirmDialog, confirm } = useConfirmDialog()
  const lang = useListLanguage()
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
            return (
              <CategoryRow
                key={main.id}
                category={main}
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
                  main.children.map((child) => (
                    <CategoryRow
                      key={child.id}
                      category={child}
                      onDelete={() => handleDelete(child)}
                      {...permissions}
                    />
                  ))}
              </CategoryRow>
            )
          })}
        </ul>
      )}
      {confirmDialog}
    </div>
  )
}
