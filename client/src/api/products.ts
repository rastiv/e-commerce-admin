import axiosInstance from '@/lib/axios-instance'
import type { Product } from '@/types/product'

export const getProducts = async (): Promise<Array<Product> | null> => {
  try {
    const response = await axiosInstance.get<Array<Product>>('/products')
    return response.data
  } catch (error) {
    console.error('Failed to fetch products : ', error)
    return null
  }
}

export const deleteProduct = async (id: number): Promise<void> => {
  try {
    await axiosInstance.delete(`/products/${id}`)
  } catch (error) {
    console.error('Failed to delete product : ', error)
  }
}
