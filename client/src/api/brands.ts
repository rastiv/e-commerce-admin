import { queryOptions } from '@tanstack/react-query'
import type { Brand, BrandForm, BrandsList } from '@/types/brand'
import type { BrandsPageSearchType } from '@/types/search'
import axiosInstance from '@/lib/axios-instance'
import { formatDatetime, removeKeys } from '@/lib/utils'

export const getBrands = async (
  params: BrandsPageSearchType,
): Promise<{
  data: Array<BrandsList>
  total: number
}> => {
  const result = await axiosInstance.get('/brands', { params })

  const data = result.data.map((brand: Brand) => {
    const reducedBrand = removeKeys(brand, ['description'])
    return {
      ...reducedBrand,
      createdAt: formatDatetime(reducedBrand.createdAt),
      updatedAt: formatDatetime(reducedBrand.updatedAt),
    }
  })

  const total = result.headers['x-total-count'] ?? data.length

  return { data, total }
}

export const brandsQueryOptions = (search: BrandsPageSearchType) =>
  queryOptions({
    queryKey: ['brands', search],
    queryFn: () => getBrands(search),
    placeholderData: (previousData) => previousData,
  })

export const getBrand = async (brandId: number): Promise<BrandForm> => {
  const brand = await axiosInstance.get<Brand>(`/brands/${brandId}`)
  return removeKeys(brand.data, ['createdAt', 'updatedAt']) as BrandForm
}

export const brandQueryOptions = (brandId: number) =>
  queryOptions({
    queryKey: ['brand', { brandId }],
    queryFn: () => getBrand(brandId),
  })

export const createBrand = async (params: BrandForm): Promise<BrandForm> => {
  // 1) check if brand name is taken
  const brandExists = await axiosInstance.get(`/brands?name=${params.name}`)
  if (brandExists.data.length) {
    throw new Error('Brand name is taken')
  }

  // 2) insert brand into DB
  const today = new Date()
  const result = await axiosInstance.post('/brands', {
    ...params,
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
  })

  // 3) return data for the newly created brand
  return result.data
}

export const editBrand = async (params: BrandForm): Promise<Brand> => {
  // 1) check if brand name is taken
  const brandExists = await axiosInstance.get(`/brands?name=${params.name}`)
  if (brandExists.data.length) {
    const {
      data: [{ id }],
    } = brandExists
    if (id !== params.id) throw new Error('Email addres is taken')
  }

  // 2) edit brand
  const today = new Date()
  const result = await axiosInstance.patch(`/brands/${params.id}`, {
    ...params,
    updatedAt: today.toISOString(),
  })

  // 3) return data for the newly created brand
  return result.data
}

export const deleteBrand = async (brandId: number): Promise<void> => {
  await axiosInstance.delete(`/brands/${brandId}`)
}
