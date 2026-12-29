// The colors a product's variants come in, as ids. The client translates
// them, like roles and genders, and the API accepts only these. In the
// order a list of colors shows them.
export const COLOR_IDS = [
  'black',
  'white',
  'grey',
  'beige',
  'brown',
  'red',
  'orange',
  'yellow',
  'lime',
  'green',
  'blue',
  'navy',
  'purple',
  'pink',
] as const

export type Color = (typeof COLOR_IDS)[number]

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
