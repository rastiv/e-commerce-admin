import type { Color } from 'shopdesk-shared/colors'

// The ids of the product colors are defined once, in shared/, for the
// client and the API
export * from 'shopdesk-shared/colors'

// How each color is painted. A Record over Color, so a new color without a
// swatch is a type error.
export const COLOR_SWATCHES: Record<Color, string> = {
  black: '#171717',
  white: '#ffffff',
  grey: '#9ca3af',
  beige: '#d9c7a3',
  brown: '#7c4a2d',
  red: '#dc2626',
  orange: '#f97316',
  yellow: '#facc15',
  lime: '#a3e635',
  green: '#166534',
  blue: '#2563eb',
  navy: '#1e3a5f',
  purple: '#7e22ce',
  pink: '#f472b6',
}
