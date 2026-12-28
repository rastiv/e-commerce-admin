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
