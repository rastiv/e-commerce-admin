import type { AuthUser } from './auth/user'

// The Hono environment of every route. Env, with the DB binding, is
// generated from wrangler.jsonc by `pnpm run types`. The variables are set
// by the auth middleware (src/auth/middleware.ts).
export type AppEnv = {
  Bindings: Env
  Variables: {
    user: AuthUser
  }
}
