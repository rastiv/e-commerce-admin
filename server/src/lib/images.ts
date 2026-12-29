import type { ImageType } from 'shopdesk-shared/images'

// Uploads in R2. The nightly restore deletes everything under it.
export const UPLOAD_PREFIX = 'uploads/'

// For all visitors together. With files of at most 2 MB, a day stays under
// 400 MB, far from R2's free 10 GB.
export const MAX_UPLOADS_PER_DAY = 200

export const EXTENSIONS: Record<ImageType, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

const startsWith = (bytes: Uint8Array, start: Array<number>, offset = 0) =>
  start.every((byte, index) => bytes[offset + index] === byte)

// What a file is, by the bytes every file of that kind starts with.
// undefined for anything else.
export const imageTypeOf = (bytes: Uint8Array): ImageType | undefined => {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return 'image/png'
  }
  // "RIFF", the size, and "WEBP"
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return 'image/webp'
  }
}

// The address of a file, from its key in product_images. The API serves the
// uploads, and the demo's own images are static files of the client.
export const imageUrl = (key: string) =>
  key.startsWith(UPLOAD_PREFIX)
    ? `/api/images/${key.slice(UPLOAD_PREFIX.length)}`
    : `/${key}`
