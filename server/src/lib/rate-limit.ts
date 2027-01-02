import { createMiddleware } from 'hono/factory'
import type { AppEnv } from '../types'

// The free plan allows 100,000 written rows a day for the whole Cloudflare
// account, so one script could stop the demo, and every other project with a
// database, until midnight UTC. These limits slow such a script down.
//
// They are counted by address and not by user, as all visitors of a role
// share one demo account. Cloudflare counts them in each of its locations
// apart, and only roughly, which is enough here. The numbers are in
// wrangler.jsonc.

// Which limit a request counts towards, if any. Reading has none, and neither
// does signing out, as it can only end a session that was counted.
export const rateLimitOf = (method: string, path: string) => {
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return null
  if (path === '/api/auth/logout') return null
  return path === '/api/auth/demo' ? 'SIGN_IN_LIMIT' : 'CHANGE_LIMIT'
}

// One connection usually has a whole /64 of IPv6 addresses, and could take a
// new one for each request. So an IPv6 address counts by its first 4 groups.
export const rateLimitKey = (address: string) => {
  if (!address.includes(':')) return address
  const split = (part: string) => (part ? part.split(':') : [])
  const gap = address.indexOf('::')
  const groups = split(gap < 0 ? address : address.slice(0, gap))
  if (gap >= 0) {
    // "::" stands for as many zeros as are missing from the 8 groups
    const last = split(address.slice(gap + 2))
    while (groups.length + last.length < 8) groups.push('0')
    groups.push(...last)
  }
  return groups
    .slice(0, 4)
    .map((group) => group.toLowerCase().replace(/^0+(?=.)/, ''))
    .join(':')
}

export const rateLimit = createMiddleware<AppEnv>(async (c, next) => {
  const limit = rateLimitOf(c.req.method, c.req.path)
  // Cloudflare sets it on every request, and a visitor cannot change it.
  // Only the tests send requests without it.
  const address = c.req.header('cf-connecting-ip')

  if (limit && address) {
    const { success } = await c.env[limit].limit({ key: rateLimitKey(address) })
    if (!success) {
      return c.json({ error: 'too_many_requests' }, 429, {
        'Retry-After': '60',
      })
    }
  }
  return next()
})
