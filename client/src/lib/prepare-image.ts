import { ApiError } from './api-client'

// Large enough for a product page, on a sharp screen too
export const MAX_SIDE = 1600

// The size that fits in a square of MAX_SIDE. Smaller images keep theirs.
export const fitInside = (width: number, height: number, max = MAX_SIDE) => {
  const scale = Math.min(1, max / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.85))

// A photo as it is sent: scaled down and packed again as WebP, which takes
// a phone's photo from megabytes to about 200 kB. The browser does it, as
// the Worker has no CPU time for it. Drawing it anew also leaves out the
// photo's hidden data, such as where it was taken. The API checks the file
// anyway.
export const prepareImage = async (file: Blob): Promise<Blob> => {
  const bitmap = await createImageBitmap(file).catch(() => {
    // Not an image, or of a kind this browser cannot read
    throw new ApiError('unsupported_image')
  })
  try {
    const canvas = document.createElement('canvas')
    Object.assign(canvas, fitInside(bitmap.width, bitmap.height))
    const context = canvas.getContext('2d')
    if (!context) throw new ApiError('unsupported_image')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    // A browser that cannot write WebP, such as Safari, gives a PNG instead
    const webp = await toBlob(canvas, 'image/webp')
    if (webp?.type === 'image/webp') return webp
    // JPEG has no transparency, which would turn black
    context.globalCompositeOperation = 'destination-over'
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    const jpeg = await toBlob(canvas, 'image/jpeg')
    if (!jpeg) throw new ApiError('unsupported_image')
    return jpeg
  } finally {
    bitmap.close()
  }
}

// An image as a file for the editor, which takes no relative address and
// cannot read SVG, as the demo products' drawings are. Those become PNG.
export const loadImage = async (url: string): Promise<Blob> => {
  const response = await fetch(url)
  if (!response.ok) throw new ApiError('not_found', response.status)
  const blob = await response.blob()
  if (!blob.type.startsWith('image/svg')) return blob

  const image = new Image()
  image.src = url
  await image.decode()
  // A drawing is sharp at any size, so it gets the largest one
  const scale = MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight, 1)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.naturalWidth * scale)
  canvas.height = Math.round(image.naturalHeight * scale)
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height)
  const png = await toBlob(canvas, 'image/png')
  if (!png) throw new ApiError('unsupported_image')
  return png
}
