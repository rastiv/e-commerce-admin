import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { SESSION_TTL_MS } from './session'
import type { Context } from 'hono'

// Sent as `__Host-session`. The __Host- prefix makes the browser accept the
// cookie only with Secure, Path=/ and no Domain, so a subdomain cannot set
// or overwrite it. Browsers treat http://localhost as secure, so this also
// works in development.
const NAME = 'session'

export const readSessionCookie = (c: Context) => getCookie(c, NAME, 'host')

export const setSessionCookie = (c: Context, token: string) =>
  setCookie(c, NAME, token, {
    prefix: 'host',
    path: '/',
    secure: true,
    // Not readable from JavaScript, so a script injected into the page
    // cannot steal the session
    httpOnly: true,
    // Not sent with requests that other sites start, except plain links
    sameSite: 'Lax',
    maxAge: SESSION_TTL_MS / 1000,
  })

export const clearSessionCookie = (c: Context) =>
  deleteCookie(c, NAME, { prefix: 'host', path: '/', secure: true })
