import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type {
  Customer,
  CustomerAddress,
  CustomerForm,
  CustomersList,
} from '@/types/customers'
import type { CustomersPageSearchType } from '@/types/search'

// A customer as the API sends it: a missing value is null
type ApiCustomer = Omit<
  Customer,
  'country' | 'city' | 'address' | 'phone' | 'gender' | 'birthDate'
> & {
  country: Customer['country'] | null
  city: string | null
  phone: string | null
  gender: Customer['gender'] | null
  birthDate: string | null
}

const defaultAddress = ({ addresses }: Pick<Customer, 'addresses'>) =>
  addresses?.find(({ isDefault }) => isDefault)

const fromApiCustomer = (customer: ApiCustomer): Customer => ({
  ...customer,
  country: customer.country ?? '',
  city: customer.city ?? '',
  address: defaultAddress(customer)?.address ?? '',
  phone: customer.phone ?? '',
  gender: customer.gender ?? undefined,
  birthDate: customer.birthDate ?? undefined,
})

// The form has one address, the default one. The others stay as they are.
const toAddresses = (
  { firstName, lastName, phone, country, city, address }: CustomerForm,
  current: Array<CustomerAddress> = [],
): Array<CustomerAddress> => {
  const others = current.filter(({ isDefault }) => !isDefault)
  // Cleared in the form: the next one becomes the default
  if (!country) {
    return others.map((other, index) => ({ ...other, isDefault: index === 0 }))
  }
  const old = defaultAddress({ addresses: current })
  const isSamePlace =
    old?.country === country &&
    old.city === city &&
    (old.address ?? '') === (address ?? '')
  return [
    {
      firstName,
      lastName,
      phone: phone || null,
      ...old,
      country,
      city,
      address: address || null,
      // The form does not show it, and another place has another one
      postalCode: isSamePlace ? old.postalCode : null,
      isDefault: true,
    },
    ...others,
  ]
}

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
}: CustomerForm) => ({
  email,
  firstName,
  lastName,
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
    { ...toApiBody(values), addresses: toAddresses(values) },
  )
  return fromApiCustomer(data.customer)
}

export const editCustomer = async (
  values: CustomerForm & Pick<Customer, 'id' | 'registeredAt' | 'addresses'>,
): Promise<Customer> => {
  const { data } = await apiClient.patch<{ customer: ApiCustomer }>(
    `/customers/${values.id}`,
    {
      ...toApiBody(values),
      // A guest's address is only in the orders
      ...(values.registeredAt
        ? { addresses: toAddresses(values, values.addresses) }
        : {}),
    },
  )
  return fromApiCustomer(data.customer)
}

export const deleteCustomer = async (customerId: number): Promise<void> => {
  await apiClient.delete(`/customers/${customerId}`)
}
