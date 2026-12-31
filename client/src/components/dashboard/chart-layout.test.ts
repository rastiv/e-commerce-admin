import { expect, test } from 'vitest'
import { HEIGHT, RIGHT, layoutChart } from './chart-layout'

const column = (sales: number, index: number) => ({
  start: `2020-01-0${index + 1}T00:00:00.000Z`,
  sales,
  orderCount: 1,
})
const past = [1, 2, 3, 4].map((day) => new Date(2020, 0, day))
const layoutOf = (sales: Array<number>, bounds = past, width = 500) =>
  layoutChart({
    columns: sales.map(column),
    bounds,
    width,
    formatTick: (cents) => String(cents / 100),
  })

test('spreads the points over the width, each at the height of its sales', () => {
  const { points, left, average, peak } = layoutOf([0, 30000, 15000])
  expect(points.map(({ x }) => x)).toEqual([
    left,
    (left + 500 - RIGHT) / 2,
    500 - RIGHT,
  ])
  expect(points[0].y).toBe(HEIGHT)
  expect(points[2].y).toBeGreaterThan(points[1].y)
  expect(peak).toEqual(points[1])
  expect(average).toBe(15000)
})

test('leaves out the hours to come, also from the average', () => {
  const future = new Date(Date.now() + 86_400_000)
  const { points, average } = layoutOf(
    [10000, 20000, 0],
    [past[0], past[1], future, future],
  )
  expect(points).toHaveLength(2)
  expect(average).toBe(15000)
})

test('has no peak without sales, and room for the axis before its width is known', () => {
  expect(layoutOf([0, 0, 0]).peak).toBeUndefined()
  const { left, points } = layoutOf([100, 200, 300], past, 0)
  expect(points.every(({ x }) => x === left)).toBe(true)
})
