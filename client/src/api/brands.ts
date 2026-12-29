import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Brand, BrandForm, BrandsList } from '@/types/brand'
import type { BrandsPageSearchType } from '@/types/search'

// A brand as the API sends it: a missing value is null
type ApiBrand = Omit<Brand, 'url' | 'description'> & {
  url: string | null
  description: string | null
}

const fromApiBrand = (brand: ApiBrand): Brand => ({
  ...brand,
  url: brand.url ?? '',
  description: brand.description ?? '',
})

// The fields the API accepts. It stores an empty text as null.
const toApiBody = ({ name, url, description }: BrandForm) => ({
  name,
  url,
  description,
})

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: BrandsPageSearchType) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort,
  order: search._order,
  q: search.q || undefined,
})

export const getBrands = async (
  search: BrandsPageSearchType,
): Promise<{ data: Array<BrandsList>; total: number }> => {
  const { data } = await apiClient.get<{
    data: Array<ApiBrand>
    total: number
  }>('/brands', { params: toListParams(search) })

  return { data: data.data.map(fromApiBrand), total: data.total }
}

export const brandsQueryOptions = (search: BrandsPageSearchType) =>
  queryOptions({
    queryKey: ['brands', search],
    queryFn: () => getBrands(search),
    placeholderData: (previousData) => previousData,
  })

// The choices for a brand field or filter: the first ones by name, or
// those whose name or website has the text
export const brandOptionsQueryOptions = (q: string) => ({
  queryKey: ['brands', 'options', { q }],
  queryFn: async () =>
    (await getBrands({ q, _sort: 'name', _limit: 20 })).data.map(toOption),
})

const toOption = (brand: Brand) => ({ id: brand.id, label: brand.name })

export const brandOptionQueryOptions = (brandId: number) => ({
  queryKey: ['brands', 'option', { brandId }],
  queryFn: async () => toOption(await getBrand(brandId)),
})

export const getBrand = async (brandId: number): Promise<Brand> => {
  const { data } = await apiClient.get<{ brand: ApiBrand }>(
    `/brands/${brandId}`,
  )
  return fromApiBrand(data.brand)
}

export const brandQueryOptions = (brandId: number) =>
  queryOptions({
    queryKey: ['brand', { brandId }],
    queryFn: () => getBrand(brandId),
  })

export const createBrand = async (values: BrandForm): Promise<Brand> => {
  const { data } = await apiClient.post<{ brand: ApiBrand }>(
    '/brands',
    toApiBody(values),
  )
  return fromApiBrand(data.brand)
}

export const editBrand = async (
  values: BrandForm & { id: number },
): Promise<Brand> => {
  const { data } = await apiClient.patch<{ brand: ApiBrand }>(
    `/brands/${values.id}`,
    toApiBody(values),
  )
  return fromApiBrand(data.brand)
}

export const deleteBrand = async (brandId: number): Promise<void> => {
  await apiClient.delete(`/brands/${brandId}`)
}
