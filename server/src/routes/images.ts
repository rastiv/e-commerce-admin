import { Hono } from 'hono'
import { UPLOAD_PREFIX } from '../lib/images'
import { notFound } from '../lib/responses'
import type { AppEnv } from '../types'

export const imagesRoutes = new Hono<AppEnv>()

// An uploaded image. Without a session, as a shop shows its images to
// anyone, and so a page of products does not cost a session check for
// each image. The names are random, so they cannot be guessed.
imagesRoutes.get('/:file', async (c) => {
  const file = await c.env.UPLOADS.get(`${UPLOAD_PREFIX}${c.req.param('file')}`)
  if (!file) return notFound(c)
  return c.body(file.body, 200, {
    'content-type':
      file.httpMetadata?.contentType ?? 'application/octet-stream',
    // A name never gets another file, and the restore deletes it at night
    'cache-control': 'public, max-age=86400, immutable',
    etag: file.httpEtag,
    // Shown as an image and as nothing else, also when opened on its own
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; sandbox",
  })
})
