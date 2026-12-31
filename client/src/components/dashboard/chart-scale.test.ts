import { describe, expect, it } from 'vitest'
import { axisTicks, smoothPath } from './chart-scale'

describe('axisTicks', () => {
  it.each([
    [93412, [0, 25000, 50000, 75000, 100000]],
    [100000, [0, 25000, 50000, 75000, 100000]],
    [2364095, [0, 1000000, 2000000, 3000000]],
    // Whole units only
    [350, [0, 100, 200, 300, 400]],
    [900, [0, 500, 1000]],
    [0, [0, 100]],
  ])('covers %i cents with round steps', (highest, ticks) => {
    expect(axisTicks(highest)).toEqual(ticks)
  })
})

describe('smoothPath', () => {
  it('goes through the points and never beyond them', () => {
    const heights = [50, 280, 280, 40, 90, 100, 280]
    const path = smoothPath(heights.map((y, x) => ({ x: x * 30, y })))
    const curves = path
      .split('C')
      .slice(1)
      .map((curve) => curve.split(',').map(Number))
    curves.forEach(([, y1, , y2, x, y], index) => {
      const ends = [heights[index], heights[index + 1]]
      expect([x, y]).toEqual([(index + 1) * 30, ends[1]])
      // A curve stays within its control points
      for (const control of [y1, y2]) {
        expect(control).toBeGreaterThanOrEqual(Math.min(...ends))
        expect(control).toBeLessThanOrEqual(Math.max(...ends))
      }
    })
  })

  it('draws nothing without points', () => {
    expect(smoothPath([])).toBe('')
  })
})
