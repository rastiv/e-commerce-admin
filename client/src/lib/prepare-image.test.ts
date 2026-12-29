import { describe, expect, it } from 'vitest'
import { fitInside } from './prepare-image'

describe('fitInside', () => {
  it('scales the longer side down, and keeps the proportions', () => {
    expect(fitInside(4000, 3000)).toEqual({ width: 1600, height: 1200 })
    expect(fitInside(3000, 4000)).toEqual({ width: 1200, height: 1600 })
    expect(fitInside(20000, 5)).toEqual({ width: 1600, height: 1 })
  })

  it('leaves a smaller image as it is', () => {
    expect(fitInside(800, 600)).toEqual({ width: 800, height: 600 })
  })
})
