import { useState } from 'react'
import { useNavigate, useParams } from '@tanstack/react-router'
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useTranslation } from 'react-i18next'
import {
  createProduct,
  editProduct,
  nextProductNumberQueryOptions,
  productQueryOptions,
} from '@/api/products'
import { useApiErrorMessage } from '@/hooks/use-api-error-message'
import { useFormLanguages } from '@/hooks/use-form-languages'
import { useListLanguage } from '@/hooks/use-list-language'
import {
  productFormSchema,
  toProductBody,
  toProductFormValues,
} from '@/schemas/product-form'
import { ProductEditor } from './product-editor'
import { makeBaseSku } from './variant-rows'
import type { QueryClient } from '@tanstack/react-query'
import type { ProductFormType } from '@/schemas/product-form'

// A change to a product changes the list, and how many translations each
// language has
const refreshLists = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ['products'], type: 'all' }),
    queryClient.invalidateQueries({ queryKey: ['languages'], type: 'all' }),
  ])

export function ProductCreateScreen() {
  const { t } = useTranslation('products')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const { languages, defaultLanguage } = useFormLanguages()
  // Loaded with the page, and kept while it is open
  const { data } = useSuspenseQuery({
    ...nextProductNumberQueryOptions(),
    staleTime: Infinity,
  })
  const [productNumber] = useState(data)

  const form = useForm<ProductFormType>({
    resolver: zodResolver(productFormSchema(defaultLanguage)),
    defaultValues: toProductFormValues(
      languages,
      undefined,
      makeBaseSku(undefined, productNumber),
    ),
  })

  const { mutate, isPending, error } = useMutation({
    mutationFn: createProduct,
    onSuccess: async (product) => {
      await refreshLists(queryClient)
      form.reset()
      toast.success(t('toast.created'))
      navigate({
        to: '/products/$productId',
        params: { productId: String(product.id) },
      })
    },
    onError: (err) => {
      toast.error(t('toast.createFailed', { message: apiErrorMessage(err) }))
    },
  })

  return (
    <ProductEditor
      title={t('create')}
      productNumber={productNumber}
      form={form}
      languages={languages}
      isPending={isPending}
      error={error}
      onSubmit={(values) => mutate(toProductBody(values))}
    />
  )
}

export function ProductEditScreen() {
  const { t } = useTranslation('products')
  const { productId } = useParams({ strict: false })
  const id = Number(productId)
  const queryClient = useQueryClient()
  const apiErrorMessage = useApiErrorMessage()
  const lang = useListLanguage()
  const { data: product } = useSuspenseQuery(productQueryOptions(id, lang))
  const { languages, defaultLanguage } = useFormLanguages()

  const form = useForm<ProductFormType>({
    resolver: zodResolver(productFormSchema(defaultLanguage)),
    defaultValues: toProductFormValues(languages, product),
  })

  const { mutate, isPending, error } = useMutation({
    mutationFn: editProduct,
    onSuccess: async (updated) => {
      queryClient.setQueryData(productQueryOptions(id, lang).queryKey, updated)
      form.reset(toProductFormValues(languages, updated))
      toast.success(t('toast.updated'))
      await refreshLists(queryClient)
    },
    onError: (err) => {
      toast.error(t('toast.updateFailed', { message: apiErrorMessage(err) }))
    },
  })

  return (
    <ProductEditor
      title={t('edit')}
      productNumber={id}
      form={form}
      languages={languages}
      version={product.updatedAt}
      isEditMode
      isPending={isPending}
      error={error}
      onSubmit={(values) =>
        mutate({ id, ...toProductBody(values, product.translations) })
      }
    />
  )
}
