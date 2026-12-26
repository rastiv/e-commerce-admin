import type { Context } from 'hono'
import type * as z from 'zod'

// The result of reading a request: the parsed data, or the response to send
type Parsed<T> =
  { data: T; response?: never } | { data?: never; response: Response }

// 400 with the fields that failed, such as ['email'], so a client or a
// developer can see what to fix. The client checks the same rules first, so
// a user rarely sees this.
const invalidRequest = (c: Context, error?: z.ZodError) =>
  c.json(
    {
      error: 'invalid_request',
      ...(error
        ? { fields: [...new Set(error.issues.map((i) => i.path.join('.')))] }
        : {}),
    },
    400,
  )

export const readJson = async <T extends z.ZodType>(
  c: Context,
  schema: T,
): Promise<Parsed<z.output<T>>> => {
  const body: unknown = await c.req.json().catch(() => undefined)
  if (body === undefined) return { response: invalidRequest(c) }

  const result = schema.safeParse(body)
  return result.success
    ? { data: result.data }
    : { response: invalidRequest(c, result.error) }
}

export const readQuery = <T extends z.ZodType>(
  c: Context,
  schema: T,
): Parsed<z.output<T>> => {
  const result = schema.safeParse(c.req.query())
  return result.success
    ? { data: result.data }
    : { response: invalidRequest(c, result.error) }
}

// A positive whole number in the path, such as /users/12. Anything else
// is a resource that does not exist.
export const readId = (text: string) => {
  const id = Number(text)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}
