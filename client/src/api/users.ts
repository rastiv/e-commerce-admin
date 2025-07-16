import { queryOptions } from '@tanstack/react-query'
import type { ProfileForm, User, UserForm, UsersList } from '@/types/user'
import type { UsersPageSearchType } from '@/types/search'
import axiosInstance from '@/lib/axios-instance'
import { formatDatetime, removeKeys } from '@/lib/utils'

export const getUsers = async (
  params: UsersPageSearchType,
): Promise<{
  data: Array<UsersList>
  total: number
}> => {
  const result = await axiosInstance.get('/users', { params })

  const data = result.data.map((user: User) => {
    const reducedUser = removeKeys(user, [
      'address',
      'phone',
      'password',
      'permissions',
    ])
    return {
      ...reducedUser,
      createdAt: formatDatetime(reducedUser.createdAt),
      updatedAt: formatDatetime(reducedUser.updatedAt),
      avatarFallback:
        `${reducedUser.firstName.charAt(0)}${reducedUser.lastName.charAt(0)}`.toLocaleUpperCase(),
    }
  })

  const total = result.headers['x-total-count'] ?? data.length

  return { data, total }
}

export const usersQueryOptions = (search: UsersPageSearchType) =>
  queryOptions({
    queryKey: ['users', search],
    queryFn: () => getUsers(search),
    placeholderData: (previousData) => previousData,
  })

export const getUser = async (userId: number): Promise<UserForm> => {
  const user = await axiosInstance.get<User>(`/users/${userId}`)
  return removeKeys(user.data, [
    'password',
    'createdAt',
    'updatedAt',
    'isDefault',
  ]) as UserForm
}

export const userQueryOptions = (userId: number) =>
  queryOptions({
    queryKey: ['user', { userId }],
    queryFn: () => getUser(userId),
  })

export const changePassword = async (
  params: Pick<User, 'id' | 'email' | 'password'>,
): Promise<void> => {
  const today = new Date()
  await axiosInstance.patch(`/users/${params.id}`, {
    email: params.email,
    password: params.password,
    updatedAt: today.toISOString(),
  })
}

export const createUser = async (params: UserForm): Promise<UserForm> => {
  // 1) check if email is taken
  const userExists = await axiosInstance.get(`/users?email=${params.email}`)
  if (userExists.data.length) {
    throw new Error('Email addres is taken')
  }

  // 2) register user
  const today = new Date()
  const result = await axiosInstance.post('/register', {
    ...params,
    createdAt: today.toISOString(),
    updatedAt: today.toISOString(),
    isDefault: false,
  })

  // 3) return data for the newly created user
  return result.data.user
}

export const editUser = async (params: UserForm): Promise<User> => {
  // 1) check if email is taken
  const userExists = await axiosInstance.get(`/users?email=${params.email}`)
  if (userExists.data.length) {
    const {
      data: [{ id }],
    } = userExists
    if (id !== params.id) throw new Error('Email addres is taken')
  }

  // 2) edit user
  const today = new Date()
  const result = await axiosInstance.patch(`/users/${params.id}`, {
    ...params,
    updatedAt: today.toISOString(),
  })

  // 3) return data for the newly created user
  return result.data
}

export const editProfile = async (params: ProfileForm): Promise<User> => {
  // 1) check if email is taken
  const userExists = await axiosInstance.get(`/users?email=${params.email}`)
  if (userExists.data.length) {
    const {
      data: [{ id }],
    } = userExists
    if (id !== params.id) throw new Error('Email addres is taken')
  }

  // 2) edit user
  const today = new Date()
  const result = await axiosInstance.patch(`/users/${params.id}`, {
    ...params,
    updatedAt: today.toISOString(),
  })

  // 3) return data for the newly created user
  return result.data
}

export const deleteUser = async (userId: number): Promise<void> => {
  await axiosInstance.delete(`/users/${userId}`)
}
