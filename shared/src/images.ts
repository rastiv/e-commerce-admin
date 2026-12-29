// The rules for product images, for the client and the API

export const MAX_IMAGES = 10

// The client makes an image smaller before it sends it, so this is only
// reached by a request that does not come from the app
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024

// Never SVG, which can carry scripts
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export type ImageType = (typeof IMAGE_TYPES)[number]
