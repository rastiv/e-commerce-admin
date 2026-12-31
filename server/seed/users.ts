import type { Role } from 'shopdesk-shared/roles'

// The users of the demo. All names and contact details are made up, and the
// emails use example.com, which is reserved for examples and never
// delivers mail.
//
// The first four are the demo accounts, one per role. The landing page signs
// visitors in as them, one button per role (POST /api/auth/demo). They are
// marked isDefault, so the users routes can keep visitors from deleting
// them or changing their role or status, which would break those buttons.
// The others are ordinary users that visitors may edit or delete.
export type SeedUser = {
  id: number
  email: string
  password: string
  firstName: string
  lastName: string
  address: string | null
  phone: string | null
  role: Role
  avatar: string
  isActive: boolean
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export const seedUsers: Array<SeedUser> = [
  {
    id: 1,
    email: 'admin@example.com',
    password: 'Admin@01',
    firstName: 'Elena',
    lastName: 'Petrova',
    address: 'Sofia, Bulgaria',
    phone: '+359 888 123 321',
    role: 'administrator',
    avatar: 'office-lady',
    isActive: true,
    isDefault: true,
    createdAt: '2026-01-12T08:30:00.000Z',
    updatedAt: '2026-01-12T08:30:00.000Z',
  },
  {
    id: 2,
    email: 'manager@example.com',
    password: 'Manager@01',
    firstName: 'Martin',
    lastName: 'Hale',
    address: 'Bristol, United Kingdom',
    phone: '+44 117 496 0123',
    role: 'manager',
    avatar: 'office-man',
    isActive: true,
    isDefault: true,
    createdAt: '2026-01-12T08:45:00.000Z',
    updatedAt: '2026-01-12T08:45:00.000Z',
  },
  {
    id: 3,
    email: 'moderator@example.com',
    password: 'Moderator@01',
    firstName: 'Sofia',
    lastName: 'Dimitrova',
    address: 'Plovdiv, Bulgaria',
    phone: '+359 899 091 190',
    role: 'moderator',
    avatar: 'brunette-girl',
    isActive: true,
    isDefault: true,
    createdAt: '2026-01-13T09:00:00.000Z',
    updatedAt: '2026-01-13T09:00:00.000Z',
  },
  {
    id: 4,
    email: 'accountant@example.com',
    password: 'Accountant@01',
    firstName: 'Oliver',
    lastName: 'Grant',
    address: null,
    phone: null,
    role: 'accountant',
    avatar: 'hipster-man',
    isActive: true,
    isDefault: true,
    createdAt: '2026-01-13T09:15:00.000Z',
    updatedAt: '2026-01-13T09:15:00.000Z',
  },
  {
    id: 5,
    email: 'georgi.stoyanov@example.com',
    password: 'Admin@02',
    firstName: 'Georgi',
    lastName: 'Stoyanov',
    address: 'Varna, Bulgaria',
    phone: '+359 887 456 789',
    role: 'administrator',
    avatar: 'old-man',
    isActive: true,
    isDefault: false,
    createdAt: '2026-02-03T10:20:00.000Z',
    updatedAt: '2026-03-18T14:05:00.000Z',
  },
  {
    id: 6,
    email: 'clara.bennett@example.com',
    password: 'Manager@02',
    firstName: 'Clara',
    lastName: 'Bennett',
    address: 'Leeds, United Kingdom',
    phone: null,
    role: 'manager',
    avatar: 'accountant-lady',
    isActive: true,
    isDefault: false,
    createdAt: '2026-02-17T11:40:00.000Z',
    updatedAt: '2026-02-17T11:40:00.000Z',
  },
  {
    id: 7,
    email: 'nikolay.kolev@example.com',
    password: 'Moderator@02',
    firstName: 'Nikolay',
    lastName: 'Kolev',
    address: null,
    phone: '+359 878 222 333',
    role: 'moderator',
    avatar: 'office-boy',
    isActive: true,
    isDefault: false,
    createdAt: '2026-03-02T07:55:00.000Z',
    updatedAt: '2026-04-21T16:30:00.000Z',
  },
  // Deactivated, so the users list shows an inactive account
  {
    id: 8,
    email: 'maya.hristova@example.com',
    password: 'Accountant@02',
    firstName: 'Maya',
    lastName: 'Hristova',
    address: 'Burgas, Bulgaria',
    phone: null,
    role: 'accountant',
    avatar: 'office-girl',
    isActive: false,
    isDefault: false,
    createdAt: '2026-03-25T13:10:00.000Z',
    updatedAt: '2026-05-06T09:45:00.000Z',
  },
]
