import {
  EXTENSIONS,
  MAX_UPLOADS_PER_DAY,
  UPLOAD_PREFIX,
  imageUrl,
} from '../lib/images'
import type { imageTypeOf } from '../lib/images'

type ImageType = NonNullable<ReturnType<typeof imageTypeOf>>

// Stores an image in R2, and gives the key to send with a product. The file
// waits there until the nightly restore, whether a product uses it or not.
// null once the uploads of the day are used up.
export const storeImage = async (
  env: Env,
  bytes: ArrayBuffer,
  type: ImageType,
) => {
  const key = `${UPLOAD_PREFIX}${crypto.randomUUID()}.${EXTENSIONS[type]}`
  // Counts and inserts in one statement, so uploads at the same time
  // cannot pass the limit together. Before the file is stored, so a file
  // always has its row.
  const { meta } = await env.DB.prepare(
    "INSERT INTO uploads (key) SELECT ? WHERE (SELECT count(*) FROM uploads WHERE created_at >= date('now')) < ?",
  )
    .bind(key, MAX_UPLOADS_PER_DAY)
    .run()
  if (meta.changes === 0) return null

  await env.UPLOADS.put(key, bytes, { httpMetadata: { contentType: type } })
  return { key, url: imageUrl(key) }
}
