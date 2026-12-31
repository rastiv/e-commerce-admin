import { useEffect, useState } from 'react'
import { smoothPath } from './chart-scale'
import type { Point } from './chart-scale'

const DURATION = 1100
// How much later the ends of the line start than its middle
const SPREAD = 350
// The straight line is seen for a moment first
const DELAY = 250

const easeOut = (part: number) => 1 - (1 - part) ** 4

// The milliseconds since the line appeared, up to the end of the animation
const useElapsed = () => {
  const total = DELAY + DURATION + SPREAD
  const [elapsed, setElapsed] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? total : 0,
  )
  const isDone = elapsed >= total
  useEffect(() => {
    if (isDone) return
    let start: number | undefined
    let frame = requestAnimationFrame(function next(time) {
      start ??= time
      setElapsed(time - start)
      frame = requestAnimationFrame(next)
    })
    return () => cancelAnimationFrame(frame)
  }, [isDone])
  return { elapsed, isDone }
}

type SalesLineProps = {
  points: Array<Point>
  // The heights of the average and of the axis
  middle: number
  floor: number
  fill: string
  stroke: string
  glow: string
  // Shown once the line is in its place
  children: React.ReactNode
}

// The line of the chart with the area below it. It appears as a straight line
// at the average, and unfolds up and down to its points, the middle first.
export function SalesLine({
  points,
  middle,
  floor,
  fill,
  stroke,
  glow,
  children,
}: SalesLineProps) {
  const { elapsed, isDone } = useElapsed()
  const center = (points.length - 1) / 2
  const unfolded = isDone
    ? points
    : points.map(({ x, y }, index) => {
        const wait =
          DELAY + SPREAD * (Math.abs(index - center) / Math.max(center, 1))
        const part = Math.max(0, Math.min((elapsed - wait) / DURATION, 1))
        return { x, y: middle + (y - middle) * easeOut(part) }
      })
  const line = smoothPath(unfolded)

  return (
    <>
      <path d={`${line}V${floor}H${points[0].x}Z`} fill={fill} />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path
          d={line}
          strokeWidth={3}
          filter={glow}
          className="stroke-chart-1 opacity-30 dark:opacity-45"
        />
        <path d={line} stroke={stroke} strokeWidth={1.5} />
      </g>
      {isDone && children}
    </>
  )
}
