import * as z from 'zod'
import { PERMISSIONS, ROLE_IDS } from 'shopdesk-shared/roles'
import {
  createBody,
  listQuery,
  passwordBody,
  updateBody,
} from '../src/routes/users'
import { id, listOf, moment } from './schemas'
import type { RouteDocs } from './route'

export const user = z
  .strictObject({
    id,
    email: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    address: z.string().nullable(),
    phone: z.string().nullable(),
    role: z.enum(ROLE_IDS),
    avatar: z.string().nullable().describe('The id of a picture in the app'),
    isActive: z.boolean(),
    isDefault: z
      .boolean()
      .describe('Whether it is the demo account that a role signs in as'),
    createdAt: moment,
    updatedAt: moment,
    permissions: z
      .array(z.enum(PERMISSIONS))
      .describe('They follow from the role'),
  })
  .meta({ id: 'User' })

const tag = 'Users'
const answer = z.strictObject({ user })

export const userDocs: RouteDocs = {
  'GET /api/users': {
    tag,
    summary: 'List users',
    description:
      'The people who work with the panel. `q` searches the name and the email.',
    query: listQuery,
    status: 200,
    response: listOf(user),
  },
  'GET /api/users/:id': {
    tag,
    summary: 'Get a user',
    status: 200,
    response: answer,
  },
  'POST /api/users': {
    tag,
    summary: 'Add a user',
    description:
      'The password has at least 8 characters, with an upper case letter, a lower case letter and a digit. The permissions follow from the role and cannot be sent.',
    body: createBody,
    example: {
      email: 'nora.lind@example.com',
      firstName: 'Nora',
      lastName: 'Lind',
      role: 'moderator',
      isActive: true,
      password: 'Spring-2026',
    },
    status: 201,
    response: answer,
    errors: ['email_taken'],
  },
  'PATCH /api/users/:id': {
    tag,
    summary: 'Edit a user',
    description:
      'Only the sent fields change. A demo account keeps its email, role and status, and no one can change their own role or status. A user who is deactivated is signed out.',
    body: updateBody,
    exampleId: 5,
    example: { phone: '+359 2 555 0142' },
    status: 200,
    response: answer,
    errors: ['demo_account', 'own_account', 'email_taken'],
  },
  'PUT /api/users/:id/password': {
    tag,
    summary: 'Set the password of a user',
    description:
      'By the same rules as for a new user, who is then signed out everywhere. A demo account keeps its password.',
    body: passwordBody,
    exampleId: 5,
    example: { password: 'Autumn-2026' },
    status: 204,
    errors: ['demo_account'],
  },
  'DELETE /api/users/:id': {
    tag,
    summary: 'Delete a user',
    description: 'Not a demo account, and not your own.',
    status: 204,
    errors: ['demo_account', 'own_account'],
  },
}
