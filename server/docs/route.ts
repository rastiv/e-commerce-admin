import type * as z from 'zod'
import type { ErrorCode } from './errors'

// What the documentation says about one route. The rest is not written here,
// as it is known already: who may call it comes from its guard, the rules for
// the request from the zod schema that checks it, and 401, 403, 404 for an id
// and 400 for a request with rules follow from those.
export type RouteDoc = {
  tag: string
  summary: string
  description?: string
  // The very schemas that the route reads the request with
  query?: z.ZodObject
  body?: z.ZodType
  // A body that the API takes as it is, with the demo data. /docs fills it in,
  // and test/docs-examples.test.ts sends it.
  example?: unknown
  // The id or code in the path that the example is for
  exampleId?: number | string
  // For a request whose body is a file, the types it may have
  bodyTypes?: ReadonlyArray<string>
  // The answer when all goes well. No schema is an answer with no body.
  status: number
  response?: z.ZodType
  // The same for an answer that is a file
  responseTypes?: ReadonlyArray<string>
  // The other codes it may refuse with
  errors?: Array<ErrorCode>
}

// By method and path, as Hono names them, such as 'GET /api/brands/:id'
export type RouteDocs = Record<string, RouteDoc>
