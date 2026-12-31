import * as z from 'zod'
import { DOCS, errorCodesOf } from '../docs/openapi'
import { ERRORS, errorSchema } from '../docs/errors'

// A path without an id first, so /orders/filters is not taken for /orders/:id
const routes = Object.entries(DOCS)
  .map(([route, doc]) => {
    const [method, path] = route.split(' ')
    const pattern = new RegExp(`^${path.replace(/:\w+/g, '[^/]+')}$`)
    return { route, doc, method, pattern }
  })
  .sort((a, b) => Number(a.route.includes(':')) - Number(b.route.includes(':')))

// What is wrong with the documentation of an answer, or null if it describes
// it. The answer of a route that is not documented is not checked.
export const documentedProblem = (
  method: string,
  url: string,
  status: number,
  // undefined for no body
  body: unknown,
  contentType = 'application/json',
) => {
  const path = url.split('?')[0]
  const found = routes.find(
    (route) => route.method === method && route.pattern.test(path),
  )
  if (!found) return null
  const { route, doc } = found

  if (status === doc.status) {
    if (doc.responseTypes) {
      return doc.responseTypes.includes(contentType)
        ? null
        : `${route} does not document ${contentType}`
    }
    if (!doc.response) return body === undefined ? null : `${route}: has a body`
    const { error } = doc.response.safeParse(body)
    return error ? `${route}: ${z.prettifyError(error)}` : null
  }
  const code = errorCodesOf(route, doc).find(
    (item) =>
      ERRORS[item].status === status &&
      errorSchema(item).safeParse(body).success,
  )
  return code
    ? null
    : `${route} does not document ${status} ${JSON.stringify(body)}`
}

export const expectDocumented = async (
  method: string,
  url: string,
  response: Response,
) => {
  const text = await response.text()
  const isJson = response.headers.get('content-type')?.includes('json')
  const problem = documentedProblem(
    method,
    url,
    response.status,
    text === '' ? undefined : isJson ? JSON.parse(text) : text,
    response.headers.get('content-type') ?? undefined,
  )
  if (problem) throw new Error(problem)
}
