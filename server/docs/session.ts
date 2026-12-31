import * as z from 'zod'
import { demoBody } from '../src/routes/auth'
import { passwordBody, profileBody } from '../src/routes/profile'
import { user } from './users'
import type { RouteDocs } from './route'

const answer = z.strictObject({ user })

export const sessionDocs: RouteDocs = {
  'POST /api/auth/demo': {
    tag: 'Session',
    summary: 'Sign in as a role',
    description:
      'Signs in as the demo account of the role and sets the session cookie. A session that the browser had ends. It lasts until 7 days pass without use.',
    body: demoBody,
    example: { role: 'administrator' },
    status: 200,
    response: answer,
    errors: ['forbidden', 'not_found'],
  },
  'GET /api/auth/me': {
    tag: 'Session',
    summary: 'Get the signed-in user',
    status: 200,
    response: answer,
  },
  'POST /api/auth/logout': {
    tag: 'Session',
    summary: 'Sign out',
    description: 'Works without a session too.',
    status: 204,
    errors: ['forbidden'],
  },
  'PATCH /api/profile': {
    tag: 'Profile',
    summary: 'Edit your own details',
    description:
      'Only the sent fields change. The role and the status cannot change here, and a demo account keeps its email.',
    body: profileBody,
    example: { phone: '+359 2 555 0142' },
    status: 200,
    response: answer,
    errors: ['demo_account', 'email_taken'],
  },
  'PUT /api/profile/password': {
    tag: 'Profile',
    summary: 'Change your own password',
    description:
      'At least 8 characters, with an upper case letter, a lower case letter and a digit. Every other browser with a session of the user is signed out. A demo account keeps its password, so signed in as a role you get `demo_account`.',
    body: passwordBody,
    example: { currentPassword: 'Spring-2026', password: 'Autumn-2026' },
    status: 204,
    errors: ['wrong_password', 'demo_account'],
  },
}
