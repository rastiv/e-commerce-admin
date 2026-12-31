import * as z from 'zod'
import type { RouteDocs } from './route'

export const systemDocs: RouteDocs = {
  'GET /api/health': {
    tag: 'System',
    summary: 'Check that the API works',
    description: 'It runs, and its database answers.',
    status: 200,
    response: z.strictObject({ status: z.literal('ok') }),
  },
}
