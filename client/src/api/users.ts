import { queryOptions } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { ProfileForm, User, UserForm, UsersList } from '@/types/user'
import type { UsersPageSearchType } from '@/types/search'

// A user as the API sends it
export type ApiUser = Omit<User, 'address' | 'phone' | 'avatar'> & {
  address: string | null
  phone: string | null
  avatar: string | null
}

export const fromApiUser = (user: ApiUser): User => ({
  ...user,
  address: user.address ?? '',
  phone: user.phone ?? '',
  avatar: user.avatar ?? '',
})

// The fields the API accepts. It derives the permissions from the role, and
// stores an empty text as null.
const toApiBody = ({
  email,
  firstName,
  lastName,
  address,
  phone,
  role,
  avatar,
  isActive,
}: UserForm) => ({
  email,
  firstName,
  lastName,
  address,
  phone,
  role,
  avatar,
  isActive,
})

// The table keeps its state in the URL as _page, _limit, _sort and _order
const toListParams = (search: UsersPageSearchType) => ({
  page: search._page,
  limit: search._limit,
  sort: search._sort,
  order: search._order,
  q: search.q || undefined,
  role: search.role || undefined,
})

export const getUsers = async (
  search: UsersPageSearchType,
): Promise<{ data: Array<UsersList>; total: number }> => {
  const { data } = await apiClient.get<{
    data: Array<ApiUser>
    total: number
  }>('/users', { params: toListParams(search) })

  return {
    data: data.data.map((user) => ({
      ...fromApiUser(user),
      avatarFallback:
        `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toLocaleUpperCase(),
    })),
    total: data.total,
  }
}

export const usersQueryOptions = (search: UsersPageSearchType) =>
  queryOptions({
    queryKey: ['users', search],
    queryFn: () => getUsers(search),
    placeholderData: (previousData) => previousData,
  })

export const getUser = async (userId: number): Promise<User> => {
  const { data } = await apiClient.get<{ user: ApiUser }>(`/users/${userId}`)
  return fromApiUser(data.user)
}

export const userQueryOptions = (userId: number) =>
  queryOptions({
    queryKey: ['user', { userId }],
    queryFn: () => getUser(userId),
  })

export const createUser = async (
  values: UserForm & { password: string },
): Promise<User> => {
  const { data } = await apiClient.post<{ user: ApiUser }>('/users', {
    ...toApiBody(values),
    password: values.password,
  })
  return fromApiUser(data.user)
}

export const editUser = async (
  values: UserForm & { id: number },
): Promise<User> => {
  const { data } = await apiClient.patch<{ user: ApiUser }>(
    `/users/${values.id}`,
    toApiBody(values),
  )
  return fromApiUser(data.user)
}

// Sets another user's password. Signs that user out everywhere.
export const changeUserPassword = async (params: {
  id: number
  password: string
}): Promise<void> => {
  await apiClient.put(`/users/${params.id}/password`, {
    password: params.password,
  })
}

// Sets the signed-in user's own password, which needs the current one
export const changeOwnPassword = async (params: {
  currentPassword: string
  password: string
}): Promise<void> => {
  await apiClient.put('/profile/password', params)
}

export const editProfile = async (values: ProfileForm): Promise<User> => {
  const { data } = await apiClient.patch<{ user: ApiUser }>('/profile', {
    email: values.email,
    firstName: values.firstName,
    lastName: values.lastName,
    address: values.address,
    phone: values.phone,
    avatar: values.avatar,
  })
  return fromApiUser(data.user)
}

export const deleteUser = async (userId: number): Promise<void> => {
  await apiClient.delete(`/users/${userId}`)
}
