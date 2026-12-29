import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import {
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import {
  categoryQueryOptions,
  createCategory,
  editCategory,
} from '@/api/categories'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import {
  categoryFormSchema,
  toCategoryBody,
  toCategoryFormValues,
} from '@/schemas/category-form'
import { useListLanguage } from '@/hooks/use-list-language'
import { useFormLanguages } from '@/hooks/use-form-languages'
import { CategoryEditor } from './category-editor'
import type { QueryClient } from '@tanstack/react-query'
import type { CategoryFormType } from '@/schemas/category-form'

// A change to a category changes the list, and how many translations each
// language has
const refreshLists = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['categories'], type: 'all' }),
    queryClient.invalidateQueries({ queryKey: ['languages'], type: 'all' }),
  ])

export function CategoryCreateScreen() {
  const { t } = useTranslation('categories')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  // "Add subcategory" in the list opens the form with its parent chosen,
  // as ?parentId=3. The route has no search schema: DataTable navigates
  // with a search of any shape, which one would refuse.
  const search: { parentId?: number | string } = useSearch({ strict: false })
  const parentId = Number(search.parentId)
  const lang = useListLanguage()
  const { languages, defaultLanguage } = useFormLanguages()
  // Loaded with the page. Only a main category can be a parent.
  const { data: parent } = useQuery({
    ...categoryQueryOptions(parentId, lang),
    enabled: Number.isInteger(parentId) && parentId > 0,
  })
  const knownParent = parent?.parentId === null

  const form = useForm<CategoryFormType>({
    resolver: zodResolver(categoryFormSchema(defaultLanguage)),
    defaultValues: toCategoryFormValues(
      languages,
      undefined,
      knownParent ? parentId : undefined,
    ),
  })

  const { mutate, isPending } = useMutation({
    mutationFn: createCategory,
    onSuccess: async (category) => {
      await refreshLists(queryClient)
      form.reset()
      toast.success(t('toast.created'))
      navigate({
        to: '/categories/$categoryId',
        params: { categoryId: String(category.id) },
      })
    },
    onError: (err) => {
      toast.error(t('toast.createFailed', { message: apiErrorMessage(err) }))
    },
  })

  return (
    <CategoryEditor
      title={t('create')}
      form={form}
      languages={languages}
      initialParent={knownParent ? parent : null}
      isPending={isPending}
      onSubmit={(values) => mutate(toCategoryBody(values))}
    />
  )
}

export function CategoryEditScreen() {
  const { t } = useTranslation('categories')
  const { categoryId } = useParams({ strict: false })
  const id = Number(categoryId)
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const lang = useListLanguage()
  const { data: category } = useSuspenseQuery(categoryQueryOptions(id, lang))
  const { languages, defaultLanguage } = useFormLanguages()

  const form = useForm<CategoryFormType>({
    resolver: zodResolver(categoryFormSchema(defaultLanguage)),
    defaultValues: toCategoryFormValues(languages, category),
  })

  const { mutate, isPending } = useMutation({
    mutationFn: editCategory,
    onSuccess: async (updated) => {
      queryClient.setQueryData(categoryQueryOptions(id, lang).queryKey, updated)
      form.reset(toCategoryFormValues(languages, updated))
      toast.success(t('toast.updated'))
      await refreshLists(queryClient)
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })

  return (
    <CategoryEditor
      title={t('edit')}
      form={form}
      languages={languages}
      categoryId={id}
      initialParent={category.parent}
      // The API keeps a category with subcategories at the top
      parentLocked={category.childCount > 0}
      isEditMode
      isPending={isPending}
      onSubmit={(values) =>
        mutate({ id, ...toCategoryBody(values, category.translations) })
      }
    />
  )
}
