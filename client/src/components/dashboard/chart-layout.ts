import { axisTicks } from './chart-scale'
import type { SalesColumn } from '@/types/dashboard'

// All in pixels, as the chart is drawn at the width it has
export const HEIGHT = 280
export const LABELS_HEIGHT = 30
export const AXIS_GAP = 12
// Room for the glow of the last point
export const RIGHT = 16
// The least room above the highest line of the axis, and what the amount above
// the highest point needs
const MIN_TOP = 8
const PEAK_SPACE = 30
// About the width of a digit on the axis
const DIGIT_WIDTH = 6

export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max))

type LayoutOptions = {
  columns: Array<SalesColumn>
  // The moments between the columns
  bounds: Array<Date>
  width: number
  // The longest text of the axis decides where the plot starts
  formatTick: (cents: number) => string
}

// Where everything in the chart goes
export const layoutChart = ({
  columns,
  bounds,
  width,
  formatTick,
}: LayoutOptions) => {
  const highest = Math.max(...columns.map(({ sales }) => sales), 0)
  const ticks = axisTicks(highest)
  const topTick = ticks[ticks.length - 1]
  // Only as much room as the texts of this period need
  const top = Math.max(
    MIN_TOP,
    PEAK_SPACE - (1 - highest / topTick) * (HEIGHT - MIN_TOP),
  )
  const left =
    Math.max(...ticks.map((tick) => formatTick(tick).length)) * DIGIT_WIDTH +
    AXIS_GAP
  const yOf = (cents: number) => HEIGHT - (cents / topTick) * (HEIGHT - top)

  const plotWidth = Math.max(width - left - RIGHT, 0)
  const step = plotWidth / Math.max(columns.length - 1, 1)
  const xOf = (index: number) => left + step * index
  // The hours of today that are still to come have no sales to show
  const now = new Date()
  const points = columns
    .filter((_, index) => bounds[index] <= now)
    .map(({ sales }, index) => ({ x: xOf(index), y: yOf(sales) }))
  const average =
    columns.reduce((sum, { sales }) => sum + sales, 0) /
    Math.max(points.length, 1)
  const peakIndex = columns.findIndex(({ sales }) => sales === highest)
  const peak = highest > 0 ? points.at(peakIndex) : undefined

  return {
    width,
    highest,
    ticks,
    top,
    left,
    step,
    xOf,
    yOf,
    points,
    average,
    peak,
  }
}

export type ChartLayout = ReturnType<typeof layoutChart>

// The point that is pointed at, with its sales
export type ShownPoint = SalesColumn & { index: number; x: number; y: number }
