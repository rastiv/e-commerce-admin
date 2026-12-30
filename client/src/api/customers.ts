import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { Customer, CustomerForm, CustomersList } from '@/types/customers'
import type { CustomersPageSearchType } from '@/types/search'

// A customer as the API sends it: a missing value is null
type ApiCustomer = Omit<
  Customer,
  'address' | 'phone' | 'gender' | 'birthDate'
> & {
  address: string | null
  phone: string | null
  gender: Customer['gender'] | null
  birthDate: string | null
}

const fromApiCustomer = (customer: ApiCustomer): Customer => ({
  ...customer,
  address: customer.address ?? '',
  phone: customer.phone ?? '',
  gender: customer.gender ?? undefined,
  birthDate: customer.birthDate ?? undefined,
})

// The fields the API accepts. A missing gender or birth date is sent as
// null, so that clearing one in the form also clears it in the database.
const toApiBody = ({
  email,
  firstName,
  lastName,
  country,
  city,
  address,
  phone,
  gender,
  birthDate,
  isActive,
}: CustomerForm) => ({
  email,
  firstName,
  lastName,
  country,
  city,
  address,
  phone,
  gender: gender ?? null,
  birthDate: birthDate ?? null,
  isActive,
})

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: CustomersPageSearchType) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort,
  order: search._order,
  q: search.q || undefined,
  gender: search.gender || undefined,
})

export const getCustomers = async (
  search: CustomersPageSearchType,
): Promise<{ data: Array<CustomersList>; total: number }> => {
  const { data } = await apiClient.get<{
    data: Array<ApiCustomer>
    total: number
  }>('/customers', { params: toListParams(search) })

  return {
    data: data.data.map((customer) => ({
      ...fromApiCustomer(customer),
      avatarFallback:
        `${customer.firstName.charAt(0)}${customer.lastName.charAt(0)}`.toLocaleUpperCase(),
    })),
    total: data.total,
  }
}

export const customersQueryOptions = (search: CustomersPageSearchType) =>
  queryOptions({
    queryKey: ['customers', search],
    queryFn: () => getCustomers(search),
    placeholderData: (previousData) => previousData,
  })

const toOption = ({ id, firstName, lastName }: Customer) => ({
  id,
  label: `${firstName} ${lastName}`,
})

// The choices for a customer field or filter: the first ones by name, or
// those whose name, email or city has the text
export const customerOptionsQueryOptions = (q: string) => ({
  queryKey: ['customers', 'options', { q }],
  queryFn: async () =>
    (await getCustomers({ q, _sort: 'name', _limit: 20 })).data.map(toOption),
})

export const customerOptionQueryOptions = (customerId: number) => ({
  queryKey: ['customers', 'option', { customerId }],
  queryFn: async () => toOption(await getCustomer(customerId)),
})

export const getCustomer = async (customerId: number): Promise<Customer> => {
  const { data } = await apiClient.get<{ customer: ApiCustomer }>(
    `/customers/${customerId}`,
  )
  return fromApiCustomer(data.customer)
}

export const customerQueryOptions = (customerId: number) =>
  queryOptions({
    queryKey: ['customer', { customerId }],
    queryFn: () => getCustomer(customerId),
  })

export const createCustomer = async (
  values: CustomerForm,
): Promise<Customer> => {
  const { data } = await apiClient.post<{ customer: ApiCustomer }>(
    '/customers',
    toApiBody(values),
  )
  return fromApiCustomer(data.customer)
}

export const editCustomer = async (
  values: CustomerForm & { id: number },
): Promise<Customer> => {
  const { data } = await apiClient.patch<{ customer: ApiCustomer }>(
    `/customers/${values.id}`,
    toApiBody(values),
  )
  return fromApiCustomer(data.customer)
}

export const deleteCustomer = async (customerId: number): Promise<void> => {
  await apiClient.delete(`/customers/${customerId}`)
}
