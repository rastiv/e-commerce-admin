import * as z from 'zod'
import { ROLE_IDS, hasPermission } from 'shopdesk-shared/roles'
import { app } from '../src/app'
import { accessOf } from '../src/auth/middleware'
import { rateLimitOf } from '../src/lib/rate-limit'
import { brandDocs } from './brands'
import { categoryDocs } from './categories'
import { customerDocs } from './customers'
import { dashboardDocs } from './dashboard'
import { discountDocs } from './discounts'
import { ERRORS, errorSchema } from './errors'
import { languageDocs } from './languages'
import { orderDocs } from './orders'
import { paymentDocs } from './payments'
import { productDocs } from './products'
import { sessionDocs } from './session'
import { settingsDocs } from './settings'
import { systemDocs } from './system'
import { userDocs } from './users'
import type { Access } from '../src/auth/middleware'
import type { ErrorCode } from './errors'
import type { RouteDoc, RouteDocs } from './route'

// Puts together the OpenAPI description of the API, which /docs shows. It is
// not part of the Worker: `pnpm run docs` writes it to a static file.

export const DOCS: RouteDocs = {
  ...sessionDocs,
  ...productDocs,
  ...categoryDocs,
  ...brandDocs,
  ...languageDocs,
  ...orderDocs,
  ...paymentDocs,
  ...customerDocs,
  ...discountDocs,
  ...dashboardDocs,
  ...settingsDocs,
  ...userDocs,
  ...systemDocs,
}

// Every route of the API with who may call it, read from its guard
export const ROUTE_ACCESS = new Map<string, Access>()
for (const { method, path, handler } of app.routes) {
  // Middleware such as csrf() is registered with the method ALL
  if (method === 'ALL') continue
  const route = `${method} ${path}`
  const access = accessOf(handler)
  if (access || !ROUTE_ACCESS.has(route)) {
    ROUTE_ACCESS.set(route, access ?? 'public')
  }
}

// All the codes a route may refuse with. Most follow from what it is.
export const errorCodesOf = (route: string, doc: RouteDoc) => {
  const access = ROUTE_ACCESS.get(route) ?? 'public'
  const codes: Array<ErrorCode> = []
  if (doc.query || doc.body) codes.push('invalid_request')
  if (access !== 'public') codes.push('unauthorized')
  if (access !== 'public' && access !== 'signed_in') codes.push('forbidden')
  if (route.includes('/:')) codes.push('not_found')
  const [method, path] = route.split(' ')
  if (rateLimitOf(method, path)) codes.push('too_many_requests')
  return [...codes, ...(doc.errors ?? [])]
}

type JsonSchema = Record<string, unknown>

// Named schemas, such as Order, are collected here and only referred to
const convert = (
  schema: z.ZodType,
  io: 'input' | 'output',
  components: Record<string, JsonSchema>,
) => {
  const json = z.toJSONSchema(schema, {
    io,
    override: ({ jsonSchema }) => {
      // Only our tests are strict. A client must expect new fields. For a map,
      // such as the translations, it says what the map holds, and stays.
      if (jsonSchema.additionalProperties === false) {
        delete jsonSchema.additionalProperties
      }
      // What int() adds, which says nothing
      if (jsonSchema.maximum === Number.MAX_SAFE_INTEGER) {
        delete jsonSchema.maximum
      }
      if (jsonSchema.minimum === Number.MIN_SAFE_INTEGER) {
        delete jsonSchema.minimum
      }
      // The format says it, and the pattern fills a screen
      if (jsonSchema.format === 'date-time' || jsonSchema.format === 'date') {
        delete jsonSchema.pattern
      }
    },
  })
  const { $schema, $defs, ...rest } = JSON.parse(
    JSON.stringify(json).replaceAll('"#/$defs/', '"#/components/schemas/'),
  ) as JsonSchema & { $defs?: Record<string, JsonSchema> }
  for (const [name, { id, ...definition }] of Object.entries($defs ?? {})) {
    components[name] = definition
  }
  return rest as JsonSchema & {
    properties?: Record<string, JsonSchema>
    required?: Array<string>
  }
}

const jsonContent = (schema: JsonSchema, example?: unknown) => ({
  'application/json': { schema, ...(example ? { example } : {}) },
})

// A file, sent as it is
const fileContent = (types: ReadonlyArray<string>) =>
  Object.fromEntries(
    types.map((type) => [
      type,
      { schema: { type: 'string', format: 'binary' } },
    ]),
  )

const accessText = (access: Access) => {
  if (access === 'public') return 'Anyone may call it.'
  if (access === 'signed_in') return 'Needs any signed-in user.'
  const roles = ROLE_IDS.filter((role) => hasPermission(role, access))
  return `Needs the permission \`${access}\`: ${roles.join(', ')}.`
}

const operationOf = (
  route: string,
  doc: RouteDoc,
  components: Record<string, JsonSchema>,
) => {
  const access = ROUTE_ACCESS.get(route)
  if (!access) throw new Error(`There is no route ${route}`)

  const query = doc.query && convert(doc.query, 'input', components)
  const parameters = [
    ...[...route.matchAll(/:(\w+)/g)].map(([, name]) => ({
      name,
      in: 'path',
      required: true,
      schema: { type: name === 'id' ? 'integer' : 'string' },
      ...(doc.exampleId ? { example: doc.exampleId } : {}),
    })),
    ...Object.entries(query?.properties ?? {}).map(
      ([name, { description, ...schema }]) => ({
        name,
        in: 'query',
        ...(description ? { description } : {}),
        required: query?.required?.includes(name) ?? false,
        schema,
      }),
    ),
  ]

  // Several codes may share a status, such as 409
  const errors = Map.groupBy(
    errorCodesOf(route, doc),
    (code) => ERRORS[code].status,
  )
  const errorResponses = [...errors].map(([status, codes]) => [
    status,
    {
      description: codes
        .map((code) => `\`${code}\`: ${ERRORS[code].text}`)
        .join('\n\n'),
      content: jsonContent(
        convert(
          codes.length > 1
            ? z.union(codes.map(errorSchema))
            : errorSchema(codes[0]),
          'output',
          components,
        ),
      ),
    },
  ])

  const requestContent = doc.bodyTypes
    ? fileContent(doc.bodyTypes)
    : doc.body &&
      jsonContent(convert(doc.body, 'input', components), doc.example)
  const responseContent = doc.responseTypes
    ? fileContent(doc.responseTypes)
    : doc.response && jsonContent(convert(doc.response, 'output', components))

  return {
    tags: [doc.tag],
    summary: doc.summary,
    description: [doc.description, accessText(access)]
      .filter(Boolean)
      .join('\n\n'),
    ...(access === 'public' ? { security: [] } : {}),
    ...(parameters.length ? { parameters } : {}),
    ...(requestContent
      ? { requestBody: { required: true, content: requestContent } }
      : {}),
    responses: {
      [doc.status]: {
        description: responseContent ? 'Done.' : 'Done, with no body.',
        ...(responseContent ? { content: responseContent } : {}),
      },
      ...Object.fromEntries(errorResponses),
    },
  }
}

const INTRODUCTION = `The API behind the Shopdesk admin panel, a public demo. All its data is made up, and is put back every night.

**Signing in.** The session is a cookie. Open the app and choose a role, and the requests sent from this page are made as that role. They change the demo's data.

**Permissions.** The server checks each request. Every route names the permission it needs and the roles that have it.

**Languages.** The catalog is translated. \`lang\` chooses the language of the names, and where it has no translation, the default language shows.

**Money** is in whole cents, and **moments** are ISO 8601 in UTC.

**Errors** are JSON with a stable code in \`error\`. Any route may also answer 500 with \`internal_error\`.

**Examples.** The requests that change something are filled in with an example that fits the demo data. Some work only once, such as adding an item with a unique code.`

export const buildOpenApi = () => {
  const components: Record<string, JsonSchema> = {}
  const paths: Record<string, Record<string, unknown>> = {}
  for (const [route, doc] of Object.entries(DOCS)) {
    const [method, path] = route.split(' ')
    const name = path.replace(/:(\w+)/g, '{$1}')
    paths[name] ??= {}
    paths[name][method.toLowerCase()] = operationOf(route, doc, components)
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Shopdesk API',
      version: '1.0.0',
      description: INTRODUCTION,
    },
    security: [{ session: [] }],
    tags: [...new Set(Object.values(DOCS).map(({ tag }) => tag))].map(
      (name) => ({ name }),
    ),
    paths,
    components: {
      securitySchemes: {
        session: { type: 'apiKey', in: 'cookie', name: '__Host-session' },
      },
      schemas: components,
    },
  }
}
