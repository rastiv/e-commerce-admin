// The round values of the money axis, in cents, from 0 to one that is not
// below the highest amount
export const axisTicks = (highest: number, count = 4) => {
  // Not below one whole unit, as the axis shows no cents
  const rough = Math.max(highest / count, 100)
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10]
    .map((factor) => factor * power)
    .find((value) => value >= rough && value % 100 === 0)!
  const steps = Math.max(Math.ceil(highest / step), 1)
  return Array.from({ length: steps + 1 }, (_, index) => index * step)
}

export type Point = { x: number; y: number }

// A smooth line through the points, as an SVG path. It never goes above or
// below the points it connects (monotone cubic interpolation), so it shows no
// amount that was not there, such as sales below 0 beside a day with none.
export const smoothPath = (points: Array<Point>) => {
  if (points.length === 0) return ''
  const slopes = points
    .slice(1)
    .map(({ x, y }, i) => (y - points[i].y) / (x - points[i].x))
  // Flat at every peak and valley, and never steep enough to overshoot
  const tangents = points.map((_, i) => {
    if (i === 0 || i === points.length - 1) return 0
    const [before, after] = [slopes[i - 1], slopes[i]]
    if (before * after <= 0) return 0
    return (
      Math.sign(before) *
      Math.min(
        2 * Math.abs(before),
        2 * Math.abs(after),
        Math.abs(before + after) / 2,
      )
    )
  })
  const round = (value: number) => Math.round(value * 100) / 100
  return points.reduce((path, { x, y }, i) => {
    if (i === 0) return `M${round(x)},${round(y)}`
    const from = points[i - 1]
    const third = (x - from.x) / 3
    const numbers = [
      from.x + third,
      from.y + third * tangents[i - 1],
      x - third,
      y - third * tangents[i],
      x,
      y,
    ]
    return `${path}C${numbers.map(round).join(',')}`
  }, '')
}
