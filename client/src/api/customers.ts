import { queryOptions } from '@tanstack/react-query'
import type { Customer, CustomerForm, CustomersList } from '@/types/customers'
import type { CustomersPageSearchType } from '@/types/search'
import axiosInstance from '@/lib/axios-instance'
import {
  formatDate,
  formatDatetime,
  parseISODate,
  removeKeys,
} from '@/lib/utils'

export const getCustomers = async (
  params: CustomersPageSearchType,
): Promise<{
  data: Array<CustomersList>
  total: number
}> => {
  const result = await axiosInstance.get('/customers', { params })

  const data = result.data.map((customer: Customer) => {
    const reducedCustomer = removeKeys(customer, [
      'address',
      'phone',
      'password',
    ])
    return {
      ...reducedCustomer,
      birthDate: reducedCustomer.birthDate
        ? formatDate(parseISODate(reducedCustomer.birthDate))
        : undefined,
      createdAt: formatDatetime(reducedCustomer.createdAt),
      updatedAt: formatDatetime(reducedCustomer.updatedAt),
      avatarFallback:
        `${reducedCustomer.firstName.charAt(0)}${reducedCustomer.lastName.charAt(0)}`.toLocaleUpperCase(),
    }
  })

  const total = result.headers['x-total-count'] ?? data.length

  return { data, total }
}

export const customersQueryOptions = (search: CustomersPageSearchType) =>
  queryOptions({
    queryKey: ['customers', search],
    queryFn: () => getCustomers(search),
    placeholderData: (previousData) => previousData,
  })

export const getCustomer = async (
  customerId: number,
): Promise<CustomerForm> => {
  const customer = await axiosInstance.get<Customer>(`/customers/${customerId}`)
  return removeKeys(customer.data, [
    'password',
    'createdAt',
    'updatedAt',
  ]) as CustomerForm
}

export const customerQueryOptions = (customerId: number) =>
  queryOptions({
    queryKey: ['customer', { customerId }],
    queryFn: () => getCustomer(customerId),
  })

export const changePassword = async (
  params: Pick<Customer, 'id' | 'password'>,
): Promise<void> => {
  const today = new Date()
  await axiosInstance.patch(`/customers/${params.id}`, {
    password: params.password,
    updatedAt: today.toISOString(),
  })
}

export const createCustomer = async (
  params: CustomerForm,
): Promise<CustomerForm> => {
  // 1) check if email is taken
  const customerExists = await axiosInstance.get(
    `/customers?email=${params.email}`,
  )
  if (customerExists.data.length) {
    throw new Error('Email addres is taken')
  }

  // 2) insert customer into DB
  const today = new Date()
  const result = await axiosInstance.post('/customers', {
    ...params,
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
  })

  // 3) return data for the newly created customer
  return result.data
}

export const editCustomer = async (params: CustomerForm): Promise<Customer> => {
  // 1) check if email is taken
  const customerExists = await axiosInstance.get(
    `/customers?email=${params.email}`,
  )
  if (customerExists.data.length) {
    const {
      data: [{ id }],
    } = customerExists
    if (id !== params.id) throw new Error('Email addres is taken')
  }

  // 2) edit customer
  const today = new Date()
  const result = await axiosInstance.patch(`/customers/${params.id}`, {
    ...params,
    updatedAt: today.toISOString(),
  })

  // 3) return data for the newly created customer
  return result.data
}

export const deleteCustomer = async (customerId: number): Promise<void> => {
  await axiosInstance.delete(`/customers/${customerId}`)
}
