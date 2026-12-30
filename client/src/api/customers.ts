import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type {
  Customer,
  CustomerAddress,
  CustomerDetails,
  CustomerWithAddresses,
  NewCustomer,
} from '@/types/customers'
import type { CustomersPageSearchType } from '@/types/search'

// A customer as the API sends it: a missing value is null
type FromApi<TCustomer extends Customer> = Omit<
  TCustomer,
  'country' | 'city' | 'phone' | 'gender' | 'birthDate'
> & {
  country: Customer['country'] | null
  city: string | null
  phone: string | null
  gender: Customer['gender'] | null
  birthDate: string | null
}

const optionalValues = (customer: FromApi<Customer>) => ({
  country: customer.country ?? '',
  city: customer.city ?? '',
  phone: customer.phone ?? '',
  gender: customer.gender ?? undefined,
  birthDate: customer.birthDate ?? undefined,
})

type OneCustomer = { customer: FromApi<CustomerWithAddresses> }
const fromAnswer = ({ customer }: OneCustomer): CustomerWithAddresses => ({
  ...customer,
  ...optionalValues(customer),
})

// The fields the API accepts. A missing gender or birth date is sent as
// null, so that clearing one in the form also clears it in the database.
const toApiBody = ({
  email,
  firstName,
  lastName,
  phone,
  gender,
  birthDate,
  isActive,
}: CustomerDetails) => ({
  email,
  firstName,
  lastName,
  phone,
  gender: gender ?? null,
  birthDate: birthDate ?? null,
  isActive,
})

type CustomersPage = { data: Array<Customer>; total: number }

// The newest customers come first, unless the URL says otherwise
export const CUSTOMERS_DEFAULT_SORT = {
  sort: 'createdAt',
  order: 'desc',
} as const

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: CustomersPageSearchType) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort ?? CUSTOMERS_DEFAULT_SORT.sort,
  order: search._order ?? CUSTOMERS_DEFAULT_SORT.order,
  q: search.q || undefined,
  segment: search.segment,
  type: search.type,
  marketingConsent: search.marketingConsent,
  gender: search.gender,
})

export const getCustomers = async (
  search: CustomersPageSearchType,
): Promise<CustomersPage> => {
  const { data } = await apiClient.get<{
    data: Array<FromApi<Customer>>
    total: number
  }>('/customers', { params: toListParams(search) })
  return {
    data: data.data.map((customer) => ({
      ...customer,
      ...optionalValues(customer),
    })),
    total: data.total,
  }
}

export const customersQueryOptions = (search: CustomersPageSearchType) =>
  queryOptions({
    queryKey: ['customers', search],
    queryFn: () => getCustomers(search),
    placeholderData: keepPreviousData,
  })

export const customerQueryOptions = (customerId: number) =>
  queryOptions({
    queryKey: ['customer', customerId],
    queryFn: async () => {
      const { data } = await apiClient.get<OneCustomer>(
        `/customers/${customerId}`,
      )
      return fromAnswer(data)
    },
  })

export const createCustomer = async (
  values: NewCustomer,
): Promise<CustomerWithAddresses> => {
  const { firstName, lastName, phone, country, city, address } = values
  const { data } = await apiClient.post<OneCustomer>('/customers', {
    ...toApiBody(values),
    addresses: country
      ? [
          {
            firstName,
            lastName,
            phone: phone || null,
            country,
            city,
            address: address || null,
            isDefault: true,
          },
        ]
      : [],
  })
  return fromAnswer(data)
}

const patchCustomer = async (customerId: number, body: object) => {
  const { data } = await apiClient.patch<OneCustomer>(
    `/customers/${customerId}`,
    body,
  )
  return fromAnswer(data)
}

export const editCustomer = (customerId: number, values: CustomerDetails) =>
  patchCustomer(customerId, toApiBody(values))

// All of them: one that is left out is deleted
export const saveAddresses = (
  customerId: number,
  addresses: Array<CustomerAddress>,
) => patchCustomer(customerId, { addresses })

// The only change of the consent the API takes: just the customer can give it
export const withdrawConsent = (customerId: number) =>
  patchCustomer(customerId, { marketingConsent: false })

export const deleteCustomer = async (customerId: number): Promise<void> => {
  await apiClient.delete(`/customers/${customerId}`)
}
